import webpush from 'web-push';
import { and, eq } from 'drizzle-orm';
import { env } from '../../config/env';
import { db } from '../../db/connection';
import { pushSubscriptions } from '../../db/schemasPath';

export type PushPayload = {
  title: string;
  body: string;
  url?: string;
  tag?: string;
};

function configured() {
  return Boolean(env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY);
}

if (configured()) {
  webpush.setVapidDetails(env.VAPID_SUBJECT, env.VAPID_PUBLIC_KEY!, env.VAPID_PRIVATE_KEY!);
}

export function getVapidPublicKey() {
  return configured() ? env.VAPID_PUBLIC_KEY! : null;
}

export async function saveSubscription(
  userId: string,
  input: { endpoint: string; keys: { p256dh: string; auth: string }; userAgent?: string },
) {
  const [row] = await db
    .insert(pushSubscriptions)
    .values({
      userId,
      endpoint: input.endpoint,
      p256dh: input.keys.p256dh,
      auth: input.keys.auth,
      userAgent: input.userAgent,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: pushSubscriptions.endpoint,
      set: {
        userId,
        p256dh: input.keys.p256dh,
        auth: input.keys.auth,
        userAgent: input.userAgent,
        updatedAt: new Date(),
      },
    })
    .returning();
  return row;
}

export async function removeSubscription(userId: string, endpoint: string) {
  await db.delete(pushSubscriptions).where(and(eq(pushSubscriptions.userId, userId), eq(pushSubscriptions.endpoint, endpoint)));
}

export async function sendPushToUser(userId: string, payload: PushPayload) {
  if (!configured()) return;

  const rows = await db.select().from(pushSubscriptions).where(eq(pushSubscriptions.userId, userId));
  if (rows.length === 0) return;

  const body = JSON.stringify(payload);
  await Promise.all(
    rows.map(async (row) => {
      try {
        await webpush.sendNotification(
          { endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } },
          body,
        );
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        // 404/410 = subscrição expirada ou revogada
        if (status === 404 || status === 410) {
          await db.delete(pushSubscriptions).where(eq(pushSubscriptions.id, row.id));
          return;
        }
        console.error('[push] falha ao enviar:', error);
      }
    }),
  );
}
