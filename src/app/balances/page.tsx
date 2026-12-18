import { Suspense } from "react";
import { balanceData } from "@/db/balances";
import { listTransactions } from "@/db/queries";
import { accountBalance } from "@/lib/balance";
import { balancesOn, bucketOf } from "@/lib/balances";
import { todayLocal } from "@/lib/dates";
import { requireUserId } from "@/lib/session";
import { addMonths, daysIn } from "@/lib/spending";
import { Accounts, type AccountView } from "./accounts";
import { NetWorth } from "./net-worth";

export const metadata = { title: "Balances · Budget" };

async function Balances() {
  const userId = await requireUserId();
  const today = todayLocal();
  const [{ accounts, snapshots, txns }, rows] = await Promise.all([balanceData(userId), listTransactions(userId, {}, 800)]);

  // Month ends since the first record (this month: today). One balancesOn per month gives every account's line.
  const first = [...snapshots.map((s) => s.date), ...txns.map((t) => t.date)].sort()[0]?.slice(0, 7) ?? today.slice(0, 7);
  const months: string[] = [];
  for (let m = first; m <= today.slice(0, 7); m = addMonths(m, 1)) months.push(m);
  const ends = months.map((m) => balancesOn(accounts, snapshots, txns, m === today.slice(0, 7) ? today : `${m}-${daysIn(m)}`));
  const now = ends.at(-1)!;

  const views: AccountView[] = accounts.map((a) => ({
    ...a,
    bucket: bucketOf(a.kind),
    cents: now.get(a.id) ?? 0,
    series: ends.map((e) => e.get(a.id) ?? 0),
    asOf: snapshots.filter((s) => s.accountId === a.id && s.date <= today).map((s) => s.date).sort().at(-1) ?? null,
    // What each row did to this account (Colby's accountBalance on one row: + in, − out).
    recent: rows.filter((r) => r.accountId === a.id || r.toAccountId === a.id).slice(0, 25)
      .map((r) => ({ id: r.id, date: r.date, description: r.description || r.category || r.type, category: r.category,
        cents: accountBalance(a.id, [r], 0) })),
  }));

  return (
    <>
      <NetWorth months={months} series={months.map((_, i) => [...ends[i].values()].reduce((s, c) => s + c, 0))}
        assets={views.reduce((s, a) => s + Math.max(0, a.cents), 0)} owed={views.reduce((s, a) => s + Math.max(0, -a.cents), 0)} />
      <Accounts accounts={views} months={months} today={today} />
    </>
  );
}

export default function BalancesPage() {
  return (
    <main className="mx-auto w-full max-w-[90rem] px-4 pb-24 pt-8 sm:px-6 lg:px-10">
      <h1 className="mb-6 text-3xl font-bold tracking-tight">Balances</h1>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-line/50" />}><Balances /></Suspense>
    </main>
  );
}
