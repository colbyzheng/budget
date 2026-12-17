import { Suspense } from "react";
import { balanceData } from "@/db/balances";
import { BUCKETS, balancesOn, bucketOf, type Bucket } from "@/lib/balances";
import { todayLocal } from "@/lib/dates";
import { formatCents } from "@/lib/money";
import { requireUserId } from "@/lib/session";
import { addMonths, daysIn } from "@/lib/spending";
import { card, cardTitle, monthName, splitCents } from "../dashboard/ui";
import { SetBalance } from "./set-balance";

export const metadata = { title: "Balances · Budget" };

async function Balances() {
  const userId = await requireUserId();
  const today = todayLocal();
  const { accounts, snapshots, txns } = await balanceData(userId);
  const now = balancesOn(accounts, snapshots, txns, today);
  const worth = [...now.values()].reduce((a, b) => a + b, 0);
  const [dollars, cents] = splitCents(Math.abs(worth));

  // Net worth at the end of each month since the first record, for the line.
  const first = [...snapshots.map((s) => s.date), ...txns.map((t) => t.date)].sort()[0]?.slice(0, 7) ?? today.slice(0, 7);
  const months: string[] = [];
  for (let m = first; m <= today.slice(0, 7); m = addMonths(m, 1)) months.push(m);
  const points = months.map((m) => {
    const end = m === today.slice(0, 7) ? today : `${m}-${daysIn(m)}`;
    return { m, cents: [...balancesOn(accounts, snapshots, txns, end).values()].reduce((a, b) => a + b, 0) };
  });
  const lo = Math.min(0, ...points.map((p) => p.cents)), hi = Math.max(1, ...points.map((p) => p.cents));
  const x = (i: number) => (points.length < 2 ? 50 : (i / (points.length - 1)) * 100);
  const y = (c: number) => 95 - ((c - lo) / (hi - lo || 1)) * 85;
  const lastMonth = points.at(-2);

  const byBucket = (Object.keys(BUCKETS) as Bucket[]).map((b) => {
    const list = accounts.filter((a) => bucketOf(a.kind) === b).map((a) => ({ ...a, cents: now.get(a.id) ?? 0 }));
    return { b, list, total: list.reduce((t, a) => t + a.cents, 0) };
  }).filter((g) => g.list.length > 0);

  return (
    <>
      <p className="text-sm font-medium text-muted">Net worth</p>
      <p className={`amount text-[clamp(3rem,9vw,4.5rem)] font-bold leading-none tracking-[-0.035em] ${worth < 0 ? "text-[var(--danger)]" : ""}`}>
        {worth < 0 ? "−" : ""}{dollars}<span className="text-[0.45em] font-semibold tracking-normal text-muted">{cents}</span>
      </p>
      {lastMonth && (
        <p className="mt-3 text-muted">
          <span className={`amount font-medium ${worth >= lastMonth.cents ? "text-back" : "text-ink"}`}>{worth >= lastMonth.cents ? "+" : "−"}{formatCents(Math.abs(worth - lastMonth.cents))}</span> since the end of {monthName(lastMonth.m)}.
        </p>
      )}

      <section className={`${card} mt-8`}>
        <h2 className={cardTitle}>Net worth over time</h2>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="mt-4 h-44 w-full overflow-visible" role="img"
          aria-label={points.map((p) => `${monthName(p.m, true)} ${formatCents(p.cents)}`).join(", ")}>
          {lo < 0 && <line x1="0" x2="100" y1={y(0)} y2={y(0)} stroke="var(--line)" vectorEffect="non-scaling-stroke" strokeDasharray="4 4" />}
          <polyline points={points.map((p, i) => `${x(i)},${y(p.cents)}`).join(" ")} fill="none" stroke="var(--ink)" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        </svg>
        <div className="mt-2 flex justify-between text-xs text-muted">
          {points.map((p) => <span key={p.m} className="group relative">{monthName(p.m, true)}
            <span className="amount pointer-events-none absolute bottom-full left-1/2 mb-1 -translate-x-1/2 whitespace-nowrap rounded bg-ink px-1.5 py-0.5 text-canvas opacity-0 transition-opacity group-hover:opacity-100">{formatCents(p.cents)}</span></span>)}
        </div>
      </section>

      <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 xl:grid-cols-4">
        {byBucket.map(({ b, list, total }) => (
          <section key={b} className={`${card} reveal`}>
            <div className="flex items-baseline justify-between gap-2">
              <h2 className={cardTitle}>{BUCKETS[b]}</h2>
              <span className={`amount font-semibold tabular-nums ${total < 0 ? "text-[var(--danger)]" : ""}`}>{formatCents(total)}</span>
            </div>
            <ul className="mt-3 space-y-2 text-sm">
              {list.map((a) => (
                <li key={a.id} className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 truncate">{a.name}</span>
                  <span className={`amount shrink-0 tabular-nums ${a.cents < 0 ? "text-muted" : ""}`}>
                    {a.kind === "credit" || a.kind === "legacy" ? (a.cents < 0 ? `${formatCents(-a.cents)} owed` : formatCents(a.cents)) : formatCents(a.cents)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <section className={`${card} mt-4`}>
        <h2 className={cardTitle}>Update a balance</h2>
        <p className="mb-4 mt-1 text-sm text-muted">Type the real balance from your bank&apos;s app; this page counts from it. For a card, enter what you owe.</p>
        <SetBalance accounts={accounts} today={today} />
      </section>
      <p className="mt-6 max-w-2xl rounded-2xl bg-surface/85 p-4 text-sm text-muted backdrop-blur">
        Card payments weren&apos;t in the sheet, so each card shows everything charged to it as owed until you log payments (a transfer from Checking to the card) or enter its real balance.
        The Bank &amp; cards total still matches the sheet&apos;s Card column once income is in.
        {" "}<a href="/review" className="font-medium text-ink underline underline-offset-2">Review accounts</a>
      </p>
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
