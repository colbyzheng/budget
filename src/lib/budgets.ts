// Monthly budgets (Colby, Dec 18).
import { MONTHLY_BUDGET_CENTS } from "./alerts";
import { daysIn } from "./spending";

// left = limit − net spending (expenses − reimbursements, the dashboard's spentCents).
// No rollover: unused budget doesn't carry into next month. The limit itself does: the latest one set
// in or before a month applies to it, until you change it.

/** One saved limit: from `month` ("2026-12-01", always the 1st) on, until a later row replaces it. */
export type BudgetRow = { categoryId: string; month: string; limitCents: number };

/** Each category's limit for `month` ("2026-12"): its latest row in that month or before. */
export function limitsFor(rows: BudgetRow[], month: string): Map<string, number> {
  const latest = new Map<string, BudgetRow>();
  for (const r of rows) {
    if (r.month.slice(0, 7) > month) continue; // set later: doesn't reach back
    const seen = latest.get(r.categoryId);
    if (!seen || r.month > seen.month) latest.set(r.categoryId, r);
  }
  return new Map([...latest].map(([id, r]) => [id, r.limitCents]));
}

/** What's left this month (below 0 = over) and the share used (0–1+, for the bar). */
export function budgetUse(limitCents: number, spentCents: number) {
  return { leftCents: limitCents - spentCents, used: Math.max(0, spentCents) / limitCents };
}


/** Days left in today's month, today included: Dec 18 → 14. */
export const daysLeft = (today: string) => daysIn(today.slice(0, 7)) - Number(today.slice(8, 10)) + 1;

/** Safe to spend (Colby, Dec 18): the monthly budget − net spent so far − subscriptions still to charge this month,
 *  then per day over the days left including today. Over budget: left goes negative, per day stops at $0. */
export function safeToSpend(spentCents: number, dueCents: number, today: string, budgetCents = MONTHLY_BUDGET_CENTS) {
  const leftCents = budgetCents - spentCents - dueCents;
  return { leftCents, perDayCents: Math.max(0, Math.floor(leftCents / daysLeft(today))) };
}
