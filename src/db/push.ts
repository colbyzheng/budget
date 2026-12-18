import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from ".";
import { pushSubscription } from "./schema";

export type PushKeys = { endpoint: string; p256dh: string; auth: string };

export const listPushSubscriptions = (userId: string) =>
  db.select().from(pushSubscription).where(eq(pushSubscription.userId, userId));

/** One row per device. Re-subscribing the same device (same endpoint) refreshes its keys. */
export async function savePushSubscription(userId: string, s: PushKeys) {
  const values = { ...s, updatedAt: new Date() };
  await db.insert(pushSubscription).values({ userId, ...values })
    .onConflictDoUpdate({ target: pushSubscription.endpoint, set: values, setWhere: eq(pushSubscription.userId, userId) });
}

export async function deletePushSubscription(userId: string, endpoint: string) {
  await db.delete(pushSubscription).where(and(eq(pushSubscription.userId, userId), eq(pushSubscription.endpoint, endpoint)));
}
