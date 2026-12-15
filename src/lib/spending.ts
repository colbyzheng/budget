// M5: what Colby spent per category in a month (Colby, Dec 15).
// spent = expenses − reimbursements. Transfers and income never count. A reimbursement counts in the
// month it arrived; a category can go below $0; money still owed doesn't count until it's paid.

/** One summed group from the database: all of a month's expenses (or reimbursements) in one category. */
export type CategorySum = { categoryId: string; category: string; type: "expense" | "reimbursement"; cents: number };
export type CategorySpending = { categoryId: string; category: string; expenseCents: number; reimbursedCents: number; spentCents: number };

/** Per category, both halves kept so the dashboard can show them separately; biggest spending first. */
export function spendingByCategory(sums: CategorySum[]): CategorySpending[] {
  const out = new Map<string, CategorySpending>();
  for (const s of sums) {
    const c = out.get(s.categoryId) ?? { categoryId: s.categoryId, category: s.category, expenseCents: 0, reimbursedCents: 0, spentCents: 0 };
    if (s.type === "expense") c.expenseCents += s.cents;
    else c.reimbursedCents += s.cents;
    c.spentCents = c.expenseCents - c.reimbursedCents;
    out.set(s.categoryId, c);
  }
  return [...out.values()].sort((a, b) => b.spentCents - a.spentCents);
}
