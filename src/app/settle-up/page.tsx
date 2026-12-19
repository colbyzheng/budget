import { Suspense } from "react";
import { paidBack } from "@/db/features";
import { owedExpenses } from "@/db/queries";
import { todayLocal } from "@/lib/dates";
import { formatCents } from "@/lib/money";
import { rankParents } from "@/lib/parents";
import { requireUserId } from "@/lib/session";
import { card } from "../dashboard/ui";
import { Hero } from "../hero";
import { OwedList } from "./owed-list";

export const metadata = { title: "Settle up · Budget" };
/** Who paid it back. "Alexander Zelle spring fling" → "Alexander" (the words before the payment app); otherwise the
 *  expense's "owed by", then the payback's own description. */
const payer = (description: string, owedBy: string | null) => {
  const [before, ...rest] = description.split(/\s+(?:zelle|venmo|cash app|paypal)\b/i);
  return (rest.length && before.trim()) || owedBy?.trim() || description.trim() || "Someone";
};
const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** Who still owes you (Colby, Dec 18): owed − paid back, per person. A payback linked to the expense
 *  lowers it; once the owed share is covered it's settled (lib/settle) and leaves. "Mark settled" takes one
 *  off by hand (forgiven, paid in cash). Below, the settled ones' paybacks, one card per expense, newest first. */
async function SettleUp() {
  const userId = await requireUserId();
  const [owed, back] = await Promise.all([owedExpenses(userId), paidBack(userId)]);
  const open = rankParents(owed, 0); // keeps only those with something left
  const total = open.reduce((t, e) => t + e.remainingCents, 0);
  const people = [...Map.groupBy(open, (e) => e.owedBy?.trim() || "Someone")]
    .map(([name, list]) => ({ name, left: list.reduce((t, e) => t + e.remainingCents, 0),
      items: list.sort((a, b) => b.date.localeCompare(a.date)).map((e) => ({ id: e.id, date: e.date, description: e.description, owed: e.owedCents, back: e.reimbursedCents, left: e.remainingCents })) }))
    .sort((a, b) => b.left - a.left);
  // One card per original expense (Dec 18 scout): the 7 Spring Fling paybacks read as one "8 × $28" card with who paid.
  // Rows come newest first, so the cards are newest payback first too.
  const year = todayLocal().slice(0, 4);
  const backThisYear = back.filter((p) => p.date.startsWith(year)).reduce((t, p) => t + p.cents, 0);
  // Still-open expenses stay up top; one moves down here once its paybacks cover the owed share (#19).
  const openIds = new Set(open.map((e) => e.id));
  const history = [...Map.groupBy(back.filter((p) => !openIds.has(p.expenseId)), (p) => p.expenseId)].map(([id, list]) => ({
    id, expense: list[0].expense || "Expense", date: list[0].expenseDate, owed: list[0].owedCents ?? 0,
    cents: list.reduce((t, p) => t + p.cents, 0),
    people: [...Map.groupBy(list, (p) => payer(p.description, p.owedBy))].map(([name, ps]) => ({ name, cents: ps.reduce((t, p) => t + p.cents, 0) })),
  }));
  const settled = open.length === 0;
  return (
    <>
      <Hero label={settled ? `Paid back in ${year}` : "Owed to you"} cents={settled ? backThisYear : total} plus={settled}
        stats={settled
          ? [{ label: "Owed to you", value: formatCents(0) }, { label: "Expenses", value: history.length }, { label: "People", value: new Set(history.flatMap((h) => h.people.map((p) => p.name))).size }]
          : [{ label: "People", value: people.length }, { label: "Expenses", value: open.length }, { label: `Back in ${year}`, value: `+${formatCents(backThisYear)}`, back: true }]} />
      {!settled && <OwedList people={people} />}

      {history.length > 0 && (
        <section className="mt-12" aria-labelledby="paid-back">
          <h2 id="paid-back" className="mb-4 px-1 text-xl font-semibold">Paid back</h2>
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 xl:grid-cols-3">
            {history.map((h) => (
              <li key={h.id} className={`${card} reveal`}>
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="truncate font-semibold">{h.expense}</h3>
                  <span className="amount shrink-0 font-semibold tabular-nums text-back">+{formatCents(h.cents)}</span>
                </div>
                <div className="mt-2 flex items-center gap-2 text-xs text-muted">
                  <span className="w-12 shrink-0 tabular-nums">{day(h.date)}</span>
                  {h.owed > 0 && <>
                    <span className="h-1 flex-1 overflow-hidden rounded-full bg-line"><span className="block h-full rounded-full bg-[var(--back)]" style={{ width: `${Math.min(100, (h.cents / h.owed) * 100)}%` }} /></span>
                    <span className="amount shrink-0 tabular-nums">of {formatCents(h.owed)}</span>
                  </>}
                </div>
                <ul className="mt-4 flex flex-wrap gap-2">
                  {h.people.map((p) => (
                    <li key={p.name} className="flex items-baseline gap-1.5 rounded-full bg-line/50 px-3 py-1 text-sm">
                      <span className="max-w-40 truncate font-medium">{p.name}</span>
                      <span className="amount tabular-nums text-muted">{formatCents(p.cents)}</span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

export default function SettleUpPage() {
  return (
    <main className="mx-auto w-full max-w-[90rem] px-4 pb-24 pt-8 sm:px-6 lg:px-10">
      <h1 className="mb-8 text-3xl font-bold tracking-tight">Settle up</h1>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-line/50" />}><SettleUp /></Suspense>
    </main>
  );
}
