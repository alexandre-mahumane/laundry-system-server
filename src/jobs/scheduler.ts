import cron from 'node-cron';
import { and, eq, isNull, lt, or, sql } from 'drizzle-orm';
import { APP_TIMEZONE } from '../config/env';
import { db } from '../db/connection';
import { subscriptions, users } from '../db/schemasPath';
import { sendSms } from '../modules/notifications/providers';
import { SubscriptionService } from '../modules/subscription/subscription.service';

const subscriptionService = new SubscriptionService();

/** Avisa por SMS os clientes cuja subscrição expira nos próximos 3 dias (no máximo 1 aviso por dia). */
async function sendExpiryReminders() {
  const due = await db
    .select({ id: subscriptions.id, expiresAt: subscriptions.expiresAt, phone: users.phone, name: users.username })
    .from(subscriptions)
    .innerJoin(users, eq(users.id, subscriptions.adminId))
    .where(
      and(
        sql`${subscriptions.status} IN ('trial', 'active')`,
        sql`${subscriptions.expiresAt} BETWEEN now() AND now() + interval '3 days'`,
        or(isNull(subscriptions.lastReminderAt), lt(subscriptions.lastReminderAt, sql`now() - interval '20 hours'`)),
      ),
    );

  for (const row of due) {
    const days = Math.max(1, Math.ceil((row.expiresAt.getTime() - Date.now()) / 86_400_000));
    await sendSms(
      row.phone,
      `Ola ${row.name.split(' ')[0]}, a sua subscricao do sistema de lavandaria expira em ${days} dia(s). Renove para nao interromper o registo de pedidos.`,
    );
    await db.update(subscriptions).set({ lastReminderAt: new Date() }).where(eq(subscriptions.id, row.id));
  }
  return due.length;
}

export function startScheduler() {
  cron.schedule(
    '0 8 * * *',
    async () => {
      try {
        const expired = await subscriptionService.expireOverdue();
        const reminded = await sendExpiryReminders();
        console.info(`[cron] subscrições expiradas: ${expired}, avisos enviados: ${reminded}`);
      } catch (error) {
        console.error('[cron] erro nas subscrições:', error);
      }
    },
    { timezone: APP_TIMEZONE },
  );
}
