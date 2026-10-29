import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import { db, DbClient } from '../../db/connection';
import { clients, invoices, laundries, laundryService, orderEvents, orderPayments, orders, orderService } from '../../db/schemasPath';
import { AuthUser } from '../../middleware/auth.middleware';
import { BadRequestError, ForbiddenError, NotFoundError } from '../../helpers/errors';
import { roundMoney } from '../../helpers/money';
import { paginate } from '../../helpers/pagination';
import { access } from '../access/access.service';
import { notifications } from '../notifications/notification.service';
import { OrdersRepository } from './orders.repository';
import { CreateOrderInput, ListOrdersInput, PaymentInput, PaymentMethod, UpdateOrderInput } from './orders.schemas';

type Order = typeof orders.$inferSelect;

export type OrderEventType =
  | 'created'
  | 'status_changed'
  | 'payment_added'
  | 'payment_voided'
  | 'details_changed'
  | 'invoice_issued';

async function logEvent(client: DbClient, orderId: string, userId: string, type: OrderEventType, details?: Record<string, unknown>) {
  await client.insert(orderEvents).values({ orderId, userId, type, details: details ?? null });
}

/** Recalcula o valor pago e o estado de pagamento a partir dos pagamentos válidos. */
async function recomputePayment(client: DbClient, order: Order) {
  const [{ paid }] = await client
    .select({ paid: sql<number>`COALESCE(SUM(${orderPayments.amount}), 0)::float` })
    .from(orderPayments)
    .where(and(eq(orderPayments.orderId, order.id), isNull(orderPayments.voidedAt)));

  const paidAmount = roundMoney(paid);
  const paymentStatus = paidAmount >= order.value ? 'paid' : paidAmount > 0 ? 'partial' : 'not_paid';
  const [updated] = await client
    .update(orders)
    .set({
      paidAmount,
      paymentStatus,
      // paidAt = momento em que ficou totalmente pago
      paidAt: paymentStatus === 'paid' ? (order.paymentStatus === 'paid' && order.paidAt ? order.paidAt : new Date()) : null,
      updatedAt: new Date(),
    })
    .where(eq(orders.id, order.id))
    .returning();
  return updated;
}

export class OrdersService {
  private repository = new OrdersRepository();

  async create(auth: AuthUser, laundryId: string, input: CreateOrderInput) {
    await access.laundry(auth, laundryId);

    const order = await db.transaction(async (tx) => {
      // Serviços vêm sempre da BD: o preço de referência e a lavandaria são validados aqui.
      const serviceIds = [...new Set(input.order.services.map((item) => item.id))];
      const catalog = await tx
        .select()
        .from(laundryService)
        .where(and(inArray(laundryService.id, serviceIds), eq(laundryService.laundryId, laundryId), eq(laundryService.isActive, true)));
      const byId = new Map(catalog.map((service) => [service.id, service]));

      const lines = input.order.services.map((item) => {
        const service = byId.get(item.id);
        if (!service) throw new BadRequestError('Um dos serviços selecionados não existe ou está inativo.');
        const unitPrice = item.unitPrice ?? service.price;
        return { ...item, unitPrice, total: roundMoney(unitPrice * item.quantity) };
      });
      const value = roundMoney(lines.reduce((sum, line) => sum + line.total, 0));

      const payment: PaymentInput | undefined =
        input.order.payment ?? (input.order.paymentStatus === 'paid' ? { amount: value, method: 'cash', reference: undefined } : undefined);
      if (payment && payment.amount > value) {
        throw new BadRequestError('O valor pago não pode ser maior que o total do pedido.');
      }

      // Cliente identificado pelo telefone (exato) dentro da lavandaria
      let [client] = await tx
        .select()
        .from(clients)
        .where(and(eq(clients.laundryId, laundryId), eq(clients.phone, input.client.phone)))
        .limit(1);
      if (!client) {
        [client] = await tx
          .insert(clients)
          .values({ ...input.client, laundryId, operatorId: auth.id })
          .returning();
      } else {
        const missing = {
          ...(input.client.email && !client.email && { email: input.client.email }),
          ...(input.client.nuit && !client.nuit && { nuit: input.client.nuit }),
        };
        if (Object.keys(missing).length) await tx.update(clients).set(missing).where(eq(clients.id, client.id));
      }

      // Número sequencial atómico por lavandaria (sem duplicados em pedidos simultâneos)
      const [{ orderSeq }] = await tx
        .update(laundries)
        .set({ orderSeq: sql`${laundries.orderSeq} + 1` })
        .where(eq(laundries.id, laundryId))
        .returning({ orderSeq: laundries.orderSeq });

      const [created] = await tx
        .insert(orders)
        .values({
          orderNumber: `PED-${orderSeq}`,
          laundryId,
          clientId: client.id,
          operatorId: auth.id,
          description: input.order.description,
          dueDate: input.order.dueDate ?? null,
          pieceCount: input.order.pieceCount ?? null,
          damageNotes: input.order.damageNotes,
          value,
        })
        .returning();

      await tx.insert(orderService).values(
        lines.map((line) => ({
          orderId: created.id,
          serviceId: line.id,
          quantity: line.quantity,
          price: line.unitPrice,
          total: line.total,
          description: line.description,
        })),
      );
      await logEvent(tx, created.id, auth.id, 'created', { value, pieceCount: created.pieceCount });

      if (payment && payment.amount > 0) {
        await tx.insert(orderPayments).values({ ...payment, orderId: created.id, laundryId, receivedBy: auth.id });
        await logEvent(tx, created.id, auth.id, 'payment_added', { amount: payment.amount, method: payment.method });
        return recomputePayment(tx, created);
      }
      return created;
    });

    void notifications.orderCreated(order);
    if (order.paymentStatus === 'paid') void notifications.orderPaid(order);
    return this.repository.findDetailed(order.id);
  }

  async update(auth: AuthUser, orderId: string, input: UpdateOrderInput) {
    const current = await access.order(auth, orderId);
    if (current.status === 'cancelled') throw new BadRequestError('Pedidos cancelados não podem ser alterados.');
    if (auth.role === 'operator' && input.status === 'cancelled' && current.status === 'delivered') {
      throw new ForbiddenError('Só o administrador pode cancelar um pedido já entregue.');
    }

    const updated = await db.transaction(async (tx) => {
      const now = new Date();
      const changes: Partial<typeof orders.$inferInsert> = {};
      const changedDetails: Record<string, unknown> = {};

      for (const key of ['description', 'dueDate', 'pieceCount', 'damageNotes'] as const) {
        if (input[key] !== undefined) {
          (changes as Record<string, unknown>)[key] = input[key];
          changedDetails[key] = input[key];
        }
      }
      if (Object.keys(changedDetails).length) await logEvent(tx, orderId, auth.id, 'details_changed', changedDetails);

      if (input.status && input.status !== current.status) {
        changes.status = input.status;
        if (input.status === 'ready') changes.readyAt = now;
        if (input.status === 'delivered') {
          changes.deliveredAt = now;
          changes.readyAt = current.readyAt ?? now;
        }
        if (input.status === 'cancelled') changes.cancelledAt = now;
        if (input.status === 'in_processing') {
          changes.readyAt = null;
          changes.deliveredAt = null;
        }
        await logEvent(tx, orderId, auth.id, 'status_changed', { from: current.status, to: input.status });
      }

      let order = current;
      if (Object.keys(changes).length) {
        [order] = await tx
          .update(orders)
          .set({ ...changes, updatedAt: now })
          .where(eq(orders.id, orderId))
          .returning();
      }

      if (input.paymentStatus === 'paid' && order.paymentStatus !== 'paid') {
        order = await this.addPaymentTx(tx, auth, order, { amount: roundMoney(order.value - order.paidAmount), method: input.paymentMethod ?? 'cash', reference: undefined });
      }
      if (input.paymentStatus === 'not_paid' && order.paidAmount > 0) {
        order = await this.voidPaymentsTx(tx, auth, order);
      }
      return order;
    });

    if (input.status === 'ready' && current.status !== 'ready') void notifications.orderReady(updated);
    if (updated.paymentStatus === 'paid' && current.paymentStatus !== 'paid') void notifications.orderPaid(updated);
    return this.repository.findDetailed(orderId);
  }

  async addPayment(auth: AuthUser, orderId: string, input: PaymentInput) {
    const current = await access.order(auth, orderId);
    if (current.status === 'cancelled') throw new BadRequestError('Não pode receber pagamentos de um pedido cancelado.');
    const updated = await db.transaction((tx) => this.addPaymentTx(tx, auth, current, input));
    if (updated.paymentStatus === 'paid' && current.paymentStatus !== 'paid') void notifications.orderPaid(updated);
    return this.repository.findDetailed(orderId);
  }

  async voidPayment(auth: AuthUser, orderId: string, paymentId: string) {
    if (auth.role === 'operator') throw new ForbiddenError('Só o administrador pode anular um pagamento.');
    const current = await access.order(auth, orderId);
    await db.transaction(async (tx) => {
      const [payment] = await tx
        .update(orderPayments)
        .set({ voidedAt: new Date(), voidedBy: auth.id })
        .where(and(eq(orderPayments.id, paymentId), eq(orderPayments.orderId, orderId), isNull(orderPayments.voidedAt)))
        .returning();
      if (!payment) throw new NotFoundError('Pagamento não encontrado ou já anulado.');
      await logEvent(tx, orderId, auth.id, 'payment_voided', { amount: payment.amount, method: payment.method });
      await recomputePayment(tx, current);
    });
    return this.repository.findDetailed(orderId);
  }

  private async addPaymentTx(tx: DbClient, auth: AuthUser, order: Order, input: PaymentInput) {
    // Bloqueia o pedido para evitar dois pagamentos simultâneos acima do total
    const [locked] = await tx.select().from(orders).where(eq(orders.id, order.id)).for('update');
    const balance = roundMoney(locked.value - locked.paidAmount);
    if (balance <= 0) throw new BadRequestError('Este pedido já está pago.');
    if (input.amount > balance) {
      throw new BadRequestError(`O valor excede o montante em falta (${balance.toFixed(2)} MT).`);
    }
    await tx.insert(orderPayments).values({
      orderId: order.id,
      laundryId: order.laundryId,
      amount: input.amount,
      method: input.method as PaymentMethod,
      reference: input.reference,
      receivedBy: auth.id,
    });
    await logEvent(tx, order.id, auth.id, 'payment_added', { amount: input.amount, method: input.method });
    return recomputePayment(tx, locked);
  }

  private async voidPaymentsTx(tx: DbClient, auth: AuthUser, order: Order) {
    if (auth.role === 'operator') throw new ForbiddenError('Só o administrador pode anular um pagamento.');
    const voided = await tx
      .update(orderPayments)
      .set({ voidedAt: new Date(), voidedBy: auth.id })
      .where(and(eq(orderPayments.orderId, order.id), isNull(orderPayments.voidedAt)))
      .returning();
    for (const payment of voided) {
      await logEvent(tx, order.id, auth.id, 'payment_voided', { amount: payment.amount, method: payment.method });
    }
    return recomputePayment(tx, order);
  }

  /**
   * Emite fatura-recibo para o pedido (uma por pedido). Preços incluem IVA.
   * Numeração sequencial por lavandaria e por ano: FT 2026/0001.
   */
  async issueInvoice(auth: AuthUser, orderId: string, input: { clientName?: string; clientNuit?: string }) {
    const order = await access.order(auth, orderId);
    if (order.status === 'cancelled') throw new BadRequestError('Não é possível faturar um pedido cancelado.');

    const [existing] = await db.select().from(invoices).where(eq(invoices.orderId, orderId));
    if (existing) return existing;

    const laundry = await access.laundry(auth, order.laundryId);
    if (!laundry.nuit) throw new BadRequestError('Configure o NUIT da lavandaria em Definições antes de emitir faturas.');

    const invoice = await db.transaction(async (tx) => {
      const [client] = await tx.select().from(clients).where(eq(clients.id, order.clientId));
      const year = Number(new Intl.DateTimeFormat('en', { timeZone: 'Africa/Maputo', year: 'numeric' }).format(new Date()));

      // Numeração reinicia a cada ano
      const [{ invoiceSeq }] = await tx
        .update(laundries)
        .set({
          invoiceSeq: sql`CASE WHEN ${laundries.invoiceYear} = ${year} THEN ${laundries.invoiceSeq} + 1 ELSE 1 END`,
          invoiceYear: year,
        })
        .where(eq(laundries.id, laundry.id))
        .returning({ invoiceSeq: laundries.invoiceSeq });

      const vatRate = laundry.vatRate;
      const total = order.value;
      const subtotal = roundMoney(total / (1 + vatRate / 100));
      const clientNuit = input.clientNuit ?? client.nuit ?? null;
      if (input.clientNuit && !client.nuit) await tx.update(clients).set({ nuit: input.clientNuit }).where(eq(clients.id, client.id));

      const [created] = await tx
        .insert(invoices)
        .values({
          laundryId: laundry.id,
          orderId,
          number: `FT ${year}/${String(invoiceSeq).padStart(4, '0')}`,
          clientName: input.clientName ?? client.name,
          clientNuit,
          clientPhone: client.phone,
          vatRate,
          subtotal,
          vat: roundMoney(total - subtotal),
          total,
          issuedBy: auth.id,
        })
        .returning();
      await logEvent(tx, orderId, auth.id, 'invoice_issued', { number: created.number });
      return created;
    });
    return invoice;
  }

  async get(auth: AuthUser, orderId: string) {
    await access.order(auth, orderId);
    return this.repository.findDetailed(orderId);
  }

  async list(auth: AuthUser, laundryId: string | undefined, filters: ListOrdersInput) {
    let laundryIds: string[];
    if (laundryId) {
      await access.laundry(auth, laundryId);
      laundryIds = [laundryId];
    } else {
      const allowed = await access.laundryIds(auth);
      if (allowed === null) throw new BadRequestError('Indique a lavandaria.');
      laundryIds = allowed;
    }

    const { rows, total } = await this.repository.list(laundryIds, filters);
    return paginate(rows, total, filters.page, filters.limit);
  }

  async track(phone: string, code?: string, laundryId?: string) {
    const result = await this.repository.track(phone, code, laundryId);
    if (result.length === 0) throw new NotFoundError('Nenhum pedido encontrado com estes dados.');
    return result;
  }

  async trackById(orderId: string) {
    const result = await this.repository.trackById(orderId);
    if (!result) throw new NotFoundError('Pedido não encontrado.');
    return result;
  }
}
