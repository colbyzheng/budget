"use server";
import { revalidatePath } from "next/cache";
import { removeBudget, saveBudget } from "@/db/budgets";
import { todayLocal } from "@/lib/dates";
import { MAX_CENTS, parseCents } from "@/lib/money";
import { requireUserId } from "@/lib/session";

/** Inline edit on /budgets: a dollar amount sets this month's limit (and on, until changed); empty removes it.
 *  Returns an error to show, or null. */
export async function setBudget(categoryId: string, input: string): Promise<string | null> {
  const userId = await requireUserId();
  if (input.trim() === "") await removeBudget(userId, categoryId);
  else {
    const cents = parseCents(input);
    if (!cents) return "Enter an amount, like 300.";
    if (cents > MAX_CENTS) return "Budgets go up to $21,474,836.47.";
    if (!(await saveBudget(userId, categoryId, todayLocal().slice(0, 7), cents))) return "Unknown category.";
  }
  revalidatePath("/budgets");
  revalidatePath("/");
  return null;
}
