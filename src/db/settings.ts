import "server-only";
import { eq, sql } from "drizzle-orm";
import { db } from ".";
import { userSettings } from "./schema";

export type Settings = typeof userSettings.$inferSelect;

export async function getSettings(userId: string): Promise<Settings | null> {
  const [row] = await db.select().from(userSettings).where(eq(userSettings.userId, userId));
  return row ?? null;
}

/** Insert the row the first time, update it after. */
export async function saveSettings(userId: string, patch: Partial<Omit<Settings, "userId">>) {
  const values = { ...patch, updatedAt: new Date() };
  await db.insert(userSettings).values({ userId, ...values })
    .onConflictDoUpdate({ target: userSettings.userId, set: values });
}

/** One wrong PIN, counted in a single UPDATE so parallel guesses can't each read the same old count.
 *  Returns the new count (0 if there's no settings row). */
export async function addPinFailure(userId: string): Promise<number> {
  const [row] = await db.update(userSettings)
    .set({ pinFailures: sql`${userSettings.pinFailures} + 1`, updatedAt: new Date() })
    .where(eq(userSettings.userId, userId))
    .returning({ failures: userSettings.pinFailures });
  return row?.failures ?? 0;
}

/** Marks `month` ("YYYY-MM") as alerted. True only for the first call that month, so the $500 push
 *  goes out once a month even if spending dips under and crosses again, or two saves race. */
export async function claimAlertMonth(userId: string, month: string): Promise<boolean> {
  const rows = await db.insert(userSettings).values({ userId, lastAlertMonth: month })
    .onConflictDoUpdate({
      target: userSettings.userId,
      set: { lastAlertMonth: month, updatedAt: new Date() },
      setWhere: sql`${userSettings.lastAlertMonth} is distinct from ${month}`,
    })
    .returning({ userId: userSettings.userId });
  return rows.length > 0;
}
