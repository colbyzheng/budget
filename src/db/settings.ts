import "server-only";
import { eq } from "drizzle-orm";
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
