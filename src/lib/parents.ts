// Which expenses a reimbursement can link to (Colby's rule, Dec 4):
// filter = someone still owes on it; rank = remaining owed closest to this amount, then newest.
export type OwedExpense = {
  id: string;
  date: string; // YYYY-MM-DD
  description: string;
  owedBy: string | null;
  owedCents: number;
  reimbursedCents: number;
};

export function rankParents(expenses: OwedExpense[], amountCents: number) {
  return expenses
    .map((e) => ({ ...e, remainingCents: e.owedCents - e.reimbursedCents }))
    .filter((e) => e.remainingCents > 0)
    .sort(
      (a, b) =>
        Math.abs(a.remainingCents - amountCents) - Math.abs(b.remainingCents - amountCents) ||
        b.date.localeCompare(a.date),
    );
}
