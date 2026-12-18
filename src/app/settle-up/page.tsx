import { Suspense } from "react";
import { owedExpenses } from "@/db/queries";
import { rankParents } from "@/lib/parents";
import { requireUserId } from "@/lib/session";
import { splitCents } from "../dashboard/ui";
import { OwedList } from "./owed-list";

export const metadata = { title: "Settle up · Budget" };

/** Who still owes you (Colby, Dec 18): owed − paid back, per person. A payback linked to the expense
 *  lowers it; at $0 it leaves. "Mark settled" takes one off by hand (forgiven, paid in cash). */
async function SettleUp() {
  const userId = await requireUserId();
  const open = rankParents(await owedExpenses(userId), 0); // keeps only those with something left
  const total = open.reduce((t, e) => t + e.remainingCents, 0);
  const people = [...Map.groupBy(open, (e) => e.owedBy?.trim() || "Someone")]
    .map(([name, list]) => ({ name, left: list.reduce((t, e) => t + e.remainingCents, 0),
      items: list.sort((a, b) => b.date.localeCompare(a.date)).map((e) => ({ id: e.id, date: e.date, description: e.description, owed: e.owedCents, back: e.reimbursedCents, left: e.remainingCents })) }))
    .sort((a, b) => b.left - a.left);
  const [dollars, cents] = splitCents(total);
  return (
    <>
      <p className="text-sm font-medium text-muted">Owed to you</p>
      <p className="amount text-[clamp(2.75rem,7vw,4rem)] font-bold leading-none tracking-[-0.035em] tabular-nums">
        {dollars}<span className="text-[0.45em] font-semibold text-muted">{cents}</span>
      </p>
      <p className="mt-2 text-sm text-muted">{people.length} {people.length === 1 ? "person" : "people"} · {open.length} expense{open.length === 1 ? "" : "s"}</p>
      {open.length === 0 ? <p className="mt-16 text-center text-muted">Everyone&apos;s paid you back.</p> : <OwedList people={people} />}
    </>
  );
}

export default function SettleUpPage() {
  return (
    <main className="mx-auto w-full max-w-4xl px-4 pb-24 pt-8 sm:px-6">
      <h1 className="mb-6 text-3xl font-bold tracking-tight">Settle up</h1>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-line/50" />}><SettleUp /></Suspense>
    </main>
  );
}
