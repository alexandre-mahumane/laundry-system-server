import { and, eq, gt, sql } from 'drizzle-orm';
import { db } from '../../db/connection';
import { clients, laundries, orders, smsAllocation, smsWalletCustomer } from '../../db/schemasPath';
import { formatMzn } from '../../helpers/money';
import { sendEmail, sendSms } from './providers';
import { sendPushToUser } from './push.service';

type Order = typeof orders.$inferSelect;

/**
 * Notificações ao cliente final da lavandaria.
 * Nunca lançam erro: uma falha no SMS/email não pode impedir o registo do pedido.
 */
export class NotificationService {
  async orderCreated(order: Order) {
    try {
      const context = await this.loadContext(order);
      if (!context?.client.email || !context.laundry.hasEmailService) return;

      await sendEmail(
        context.client.email,
        `Pedido ${order.orderNumber} recebido - ${context.laundry.name}`,
        `<p>Olá ${this.firstName(context.client.name)},</p>
         <p>Recebemos o seu pedido <strong>${order.orderNumber}</strong> no valor de <strong>${formatMzn(order.value)}</strong>.</p>
         <p>Avisaremos quando estiver pronto.</p>
         <p>${context.laundry.name} · ${context.laundry.phone}</p>`,
      );
    } catch (error) {
      console.error('[notificação] pedido criado:', error);
    }
  }

  /** Push ao admin da lavandaria quando o pedido fica totalmente pago. */
  async orderPaid(order: Order) {
    try {
      const context = await this.loadContext(order);
      if (!context) return;
      const { client, laundry } = context;
      await sendPushToUser(laundry.adminId, {
        title: 'Pedido pago',
        body: `${order.orderNumber} · ${client.name} · ${formatMzn(order.value)}`,
        url: `/pedidos?pedido=${order.id}`,
        tag: `order-paid-${order.id}`,
      });
    } catch (error) {
      console.error('[notificação] pedido pago (push):', error);
    }
  }

  async orderReady(order: Order) {
    try {
      const context = await this.loadContext(order);
      if (!context) return;
      const { client, laundry } = context;

      const creditSource = laundry.hasSmSService ? await this.consumeSmsCredit(laundry.id, laundry.adminId) : null;
      if (creditSource) {
        const due = order.value - order.paidAmount;
        const balance = due > 0 ? ` Valor a pagar: ${formatMzn(due)}.` : '';
        const sent = await sendSms(
          client.phone,
          `Ola ${this.firstName(client.name)}! O seu pedido ${order.orderNumber} esta pronto para levantamento na ${laundry.name}.${balance} Tel: ${laundry.phone}`,
        );
        if (!sent) await this.refundSmsCredit(creditSource, laundry.id, laundry.adminId);
      }

      if (client.email && laundry.hasEmailService) {
        await sendEmail(
          client.email,
          `Pedido ${order.orderNumber} pronto - ${laundry.name}`,
          `<p>Olá ${this.firstName(client.name)},</p>
           <p>O seu pedido <strong>${order.orderNumber}</strong> está pronto para levantamento.</p>
           ${order.value - order.paidAmount > 0 ? `<p>Valor a pagar: <strong>${formatMzn(order.value - order.paidAmount)}</strong></p>` : ''}
           <p>${laundry.name} · ${laundry.location} · ${laundry.phone}</p>`,
        );
      }
    } catch (error) {
      console.error('[notificação] pedido pronto:', error);
    }
  }

  private async loadContext(order: Order) {
    const [row] = await db
      .select({ client: clients, laundry: laundries })
      .from(clients)
      .innerJoin(laundries, eq(laundries.id, order.laundryId))
      .where(eq(clients.id, order.clientId));
    return row ?? null;
  }

  /** Desconta 1 SMS da alocação da lavandaria; se não houver, da carteira do admin. */
  private async consumeSmsCredit(laundryId: string, adminId: string): Promise<'allocation' | 'wallet' | null> {
    const fromAllocation = await db
      .update(smsAllocation)
      .set({ smsConsumed: sql`${smsAllocation.smsConsumed} + 1` })
      .where(and(eq(smsAllocation.companyId, laundryId), sql`${smsAllocation.smsAllocated} > ${smsAllocation.smsConsumed}`))
      .returning({ id: smsAllocation.id });
    if (fromAllocation.length > 0) return 'allocation';

    const fromWallet = await db
      .update(smsWalletCustomer)
      .set({ totalBalance: sql`${smsWalletCustomer.totalBalance} - 1` })
      .where(and(eq(smsWalletCustomer.adminId, adminId), gt(smsWalletCustomer.totalBalance, 0)))
      .returning({ id: smsWalletCustomer.id });
    if (fromWallet.length > 0) return 'wallet';

    console.warn(`[sms] sem saldo para a lavandaria ${laundryId}`);
    return null;
  }

  private async refundSmsCredit(source: 'allocation' | 'wallet', laundryId: string, adminId: string) {
    if (source === 'allocation') {
      await db
        .update(smsAllocation)
        .set({ smsConsumed: sql`GREATEST(${smsAllocation.smsConsumed} - 1, 0)` })
        .where(eq(smsAllocation.companyId, laundryId));
    } else {
      await db
        .update(smsWalletCustomer)
        .set({ totalBalance: sql`${smsWalletCustomer.totalBalance} + 1` })
        .where(eq(smsWalletCustomer.adminId, adminId));
    }
  }

  private firstName(name: string) {
    return name.trim().split(/\s+/)[0] ?? name;
  }
}

export const notifications = new NotificationService();
