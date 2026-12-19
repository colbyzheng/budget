import { isSettled, owedLeft } from "./settle";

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
    .filter((e) => !isSettled(e))
    .map((e) => ({ ...e, remainingCents: owedLeft(e) }))
    .sort(
      (a, b) =>
        Math.abs(a.remainingCents - amountCents) - Math.abs(b.remainingCents - amountCents) ||
        b.date.localeCompare(a.date),
    );
}

/** The "Pays back" choices: the ranked owed expenses, plus the expense this row already pays back even if
 *  nobody owes on it (imported paybacks link to plain expenses). Without it the select would show "Not linked"
 *  and a save would quietly drop the link. */
export function parentChoices(expenses: OwedExpense[], amountCents: number, linked?: { id: string; date: string; description: string }) {
  const ranked = rankParents(expenses, amountCents);
  if (!linked || ranked.some((p) => p.id === linked.id)) return ranked;
  return [{ ...linked, owedBy: null, owedCents: 0, reimbursedCents: 0, remainingCents: 0 }, ...ranked];
}
