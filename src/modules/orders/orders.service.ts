import { and, eq, inArray, sql } from 'drizzle-orm';
import { db } from '../../db/connection';
import { clients, laundries, laundryService, orders, orderService } from '../../db/schemasPath';
import { AuthUser } from '../../middleware/auth.middleware';
import { BadRequestError, ForbiddenError, NotFoundError } from '../../helpers/errors';
import { roundMoney } from '../../helpers/money';
import { paginate } from '../../helpers/pagination';
import { access } from '../access/access.service';
import { notifications } from '../notifications/notification.service';
import { OrdersRepository } from './orders.repository';
import { CreateOrderInput, ListOrdersInput, UpdateOrderInput } from './orders.schemas';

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
      } else if (input.client.email && !client.email) {
        await tx.update(clients).set({ email: input.client.email }).where(eq(clients.id, client.id));
      }

      // Número sequencial atómico por lavandaria (sem duplicados em pedidos simultâneos)
      const [{ orderSeq }] = await tx
        .update(laundries)
        .set({ orderSeq: sql`${laundries.orderSeq} + 1` })
        .where(eq(laundries.id, laundryId))
        .returning({ orderSeq: laundries.orderSeq });

      const now = new Date();
      const [created] = await tx
        .insert(orders)
        .values({
          orderNumber: `PED-${orderSeq}`,
          laundryId,
          clientId: client.id,
          operatorId: auth.id,
          description: input.order.description,
          value,
          paymentStatus: input.order.paymentStatus,
          paidAt: input.order.paymentStatus === 'paid' ? now : null,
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

      return created;
    });

    void notifications.orderCreated(order);
    return this.repository.findDetailed(order.id);
  }

  async update(auth: AuthUser, orderId: string, input: UpdateOrderInput) {
    const current = await access.order(auth, orderId);

    if (current.status === 'cancelled') throw new BadRequestError('Pedidos cancelados não podem ser alterados.');
    if (auth.role === 'operator') {
      if (current.paymentStatus === 'paid' && input.paymentStatus === 'not_paid') {
        throw new ForbiddenError('Só o administrador pode anular um pagamento.');
      }
      if (input.status === 'cancelled' && current.status === 'delivered') {
        throw new ForbiddenError('Só o administrador pode cancelar um pedido já entregue.');
      }
    }

    const now = new Date();
    const changes: Partial<typeof orders.$inferInsert> = { updatedAt: now };

    if (input.description !== undefined) changes.description = input.description;

    if (input.paymentStatus && input.paymentStatus !== current.paymentStatus) {
      changes.paymentStatus = input.paymentStatus;
      changes.paidAt = input.paymentStatus === 'paid' ? now : null;
    }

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
    }

    const [updated] = await db.update(orders).set(changes).where(eq(orders.id, orderId)).returning();

    if (changes.status === 'ready') void notifications.orderReady(updated);
    return this.repository.findDetailed(orderId);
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

  async track(phone: string, code?: string) {
    const result = await this.repository.track(phone, code);
    if (result.length === 0) throw new NotFoundError('Nenhum pedido encontrado com estes dados.');
    return result;
  }
}
