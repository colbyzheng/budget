import "server-only";
import { and, eq, lte } from "drizzle-orm";
import { db } from ".";
import type { BudgetRow } from "@/lib/budgets";
import { budget, category } from "./schema";

/** Every limit set in or before `month` ("2026-12"); lib/budgets picks the one that applies. */
export async function budgetRows(userId: string, month: string): Promise<BudgetRow[]> {
  return db.select({ categoryId: budget.categoryId, month: budget.month, limitCents: budget.limitCents })
    .from(budget)
    .where(and(eq(budget.userId, userId), lte(budget.month, `${month}-01`)));
}

/** Set the category's limit from `month` on. False if the category isn't this user's. */
export async function saveBudget(userId: string, categoryId: string, month: string, limitCents: number): Promise<boolean> {
  const [own] = await db.select({ id: category.id }).from(category).where(and(eq(category.userId, userId), eq(category.id, categoryId)));
  if (!own) return false;
  await db.insert(budget).values({ userId, categoryId, month: `${month}-01`, limitCents })
    .onConflictDoUpdate({ target: [budget.userId, budget.categoryId, budget.month], set: { limitCents, updatedAt: new Date() } });
  return true;
}

/** No budget for this category any more. Removes every month's row: an older one would otherwise carry forward again. */
export async function removeBudget(userId: string, categoryId: string) {
  await db.delete(budget).where(and(eq(budget.userId, userId), eq(budget.categoryId, categoryId)));
}
