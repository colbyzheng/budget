// M5: what Colby spent (Colby, Dec 15).
// spent = expenses − reimbursements. Transfers and income never count. A reimbursement counts in the
// month it arrived; a category can go below $0; money still owed doesn't count until it's paid.

/** One summed group from the database: a day's expenses (or reimbursements) in one category on one account. */
export type SpendingSum = {
  date: string; // YYYY-MM-DD
  categoryId: string;
  category: string;
  accountId: string;
  account: string;
  type: "expense" | "reimbursement";
  cents: number;
};
export type Spending = { id: string; name: string; expenseCents: number; reimbursedCents: number; spentCents: number };

/** What a sum adds to spending: an expense adds, a reimbursement takes off. */
const signed = (s: SpendingSum) => (s.type === "expense" ? s.cents : -s.cents);

/** Net spending of these sums. */
export const totalSpent = (sums: SpendingSum[]) => sums.reduce((t, s) => t + signed(s), 0);

/** Only the sums dated in `month` ("2026-12"). */
export const inMonth = (sums: SpendingSum[], month: string) => sums.filter((s) => s.date.startsWith(month));

/** Per category (or account), both halves kept so the dashboard can show them separately; biggest spending first. */
export function spendingBy(sums: SpendingSum[], by: "category" | "account"): Spending[] {
  const out = new Map<string, Spending>();
  for (const s of sums) {
    const [id, name] = by === "category" ? [s.categoryId, s.category] : [s.accountId, s.account];
    const g = out.get(id) ?? { id, name, expenseCents: 0, reimbursedCents: 0, spentCents: 0 };
    if (s.type === "expense") g.expenseCents += s.cents;
    else g.reimbursedCents += s.cents;
    g.spentCents += signed(s);
    out.set(id, g);
  }
  return [...out.values()].sort((a, b) => b.spentCents - a.spentCents);
}

/** Spent on each day of `month`: [day 1, day 2, …] (the calendar). */
export function dailySpent(sums: SpendingSum[], month: string): number[] {
  const perDay = new Array<number>(daysIn(month)).fill(0);
  for (const s of inMonth(sums, month)) perDay[Number(s.date.slice(8, 10)) - 1] += signed(s);
  return perDay;
}

/** Running total through each day of `month`: [day 1, day 1–2, …], one entry per day of the month. */
export function cumulativeByDay(sums: SpendingSum[], month: string): number[] {
  let run = 0;
  return dailySpent(sums, month).map((c) => (run += c));
}

/** Average spent per day for each weekday (0 = Sunday) over the days from `from` to `to`, inclusive.
 *  Divides by how many of that weekday there were, so a month with five Fridays isn't counted as heavier. */
export function weekdayAverages(sums: SpendingSum[], from: string, to: string): number[] {
  const total = new Array<number>(7).fill(0), count = new Array<number>(7).fill(0);
  for (let d = new Date(`${from}T12:00:00Z`); d.toISOString().slice(0, 10) <= to; d.setUTCDate(d.getUTCDate() + 1)) count[d.getUTCDay()]++;
  for (const s of sums) if (s.date >= from && s.date <= to) total[new Date(`${s.date}T12:00:00Z`).getUTCDay()] += signed(s);
  return total.map((t, i) => (count[i] ? Math.round(t / count[i]) : 0));
}

/** "2026-12", -1 → "2026-11". */
export function addMonths(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const i = y * 12 + (m - 1) + delta;
  return `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`;
}

/** 28–31. */
export function daysIn(month: string): number {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** Day-by-day average of several months' running totals (for "vs 3-month average"). A shorter month
 *  holds its final total for the missing days, so February doesn't drag the 30th and 31st down. */
export function averageDays(months: number[][]): number[] {
  const length = Math.max(0, ...months.map((m) => m.length));
  return Array.from({ length }, (_, d) =>
    Math.round(months.reduce((t, m) => t + (m[d] ?? m.at(-1) ?? 0), 0) / months.length));
}
