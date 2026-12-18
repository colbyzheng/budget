import { Suspense } from "react";
import { paidBack } from "@/db/features";
import { owedExpenses } from "@/db/queries";
import { formatCents } from "@/lib/money";
import { rankParents } from "@/lib/parents";
import { requireUserId } from "@/lib/session";
import { card, splitCents } from "../dashboard/ui";
import { OwedList } from "./owed-list";

export const metadata = { title: "Settle up · Budget" };
const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** Who still owes you (Colby, Dec 18): owed − paid back, per person. A payback linked to the expense
 *  lowers it; at $0 it leaves. "Mark settled" takes one off by hand (forgiven, paid in cash).
 *  Below, the history (Colby, Dec 18): every linked payback, by person, newest first. */
async function SettleUp() {
  const userId = await requireUserId();
  const [owed, back] = await Promise.all([owedExpenses(userId), paidBack(userId)]);
  const open = rankParents(owed, 0); // keeps only those with something left
  const total = open.reduce((t, e) => t + e.remainingCents, 0);
  const people = [...Map.groupBy(open, (e) => e.owedBy?.trim() || "Someone")]
    .map(([name, list]) => ({ name, left: list.reduce((t, e) => t + e.remainingCents, 0),
      items: list.sort((a, b) => b.date.localeCompare(a.date)).map((e) => ({ id: e.id, date: e.date, description: e.description, owed: e.owedCents, back: e.reimbursedCents, left: e.remainingCents })) }))
    .sort((a, b) => b.left - a.left);
  // Imported paybacks have no "owed by" on their expense, so the payback's own name ("Zelle Alex") stands in for the person.
  // Rows come newest first, so each group (and the groups, by first appearance) are newest first too.
  const history = [...Map.groupBy(back, (p) => p.owedBy?.trim() || p.description.trim() || "Someone")]
    .map(([name, list]) => ({ name, cents: list.reduce((t, p) => t + p.cents, 0), list }));
  const [dollars, cents] = splitCents(total);
  return (
    <>
      <p className="text-sm font-medium text-muted">Owed to you</p>
      <p className="amount text-[clamp(2.75rem,7vw,4rem)] font-bold leading-none tracking-[-0.035em] tabular-nums">
        {dollars}<span className="text-[0.45em] font-semibold text-muted">{cents}</span>
      </p>
      {open.length > 0 ? <OwedList people={people} />
        : <p className="mt-2 text-muted">Everyone&apos;s paid you back.</p>}

      {history.length > 0 && (
        <section className="mt-12" aria-labelledby="paid-back">
          <div className="mb-4 flex items-baseline justify-between gap-3 px-1">
            <h2 id="paid-back" className="text-xl font-semibold">Paid back</h2>
            <span className="amount font-semibold tabular-nums text-back">+{formatCents(back.reduce((t, p) => t + p.cents, 0))}</span>
          </div>
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 xl:grid-cols-3">
            {history.map((h) => (
              <li key={h.name} className={`${card} reveal`}>
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="truncate font-semibold">{h.name}</h3>
                  <span className="amount shrink-0 font-semibold tabular-nums text-back">+{formatCents(h.cents)}</span>
                </div>
                <ul className="mt-2 max-h-60 overflow-y-auto overscroll-contain [scrollbar-width:thin]">
                  {h.list.map((p) => (
                    <li key={p.id} className="flex items-baseline gap-3 py-1.5 text-sm">
                      <span className="w-12 shrink-0 tabular-nums text-muted">{day(p.date)}</span>
                      <span className="min-w-0 flex-1 truncate">{p.expense || "Expense"}</span>
                      <span className="amount shrink-0 tabular-nums">+{formatCents(p.cents)}</span>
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
      <h1 className="mb-6 text-3xl font-bold tracking-tight">Settle up</h1>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-line/50" />}><SettleUp /></Suspense>
    </main>
  );
}
