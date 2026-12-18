import Link from "next/link";
import { Suspense } from "react";
import { getEntryOptions, listTransactions, spendingSums } from "@/db/queries";
import { todayLocal } from "@/lib/dates";
import { monthRange, parseFilters } from "@/lib/filters";
import { formatCents } from "@/lib/money";
import { requireUserId } from "@/lib/session";
import { addMonths, inMonth, totalSpent } from "@/lib/spending";
import { Switcher } from "../dashboard/switcher";
import { MonthPicker } from "../month-picker";
import { FilterBar } from "./filter-bar";
import { TransactionTable } from "./transaction-table";

export const metadata = { title: "Transactions · Budget" };

// Session + DB reads happen per request, so they stream in behind Suspense (Cache Components rule).
async function Content({ searchParams }: { searchParams: PageProps<"/transactions">["searchParams"] }) {
  const userId = await requireUserId();
  const today = todayLocal();
  const thisMonth = today.slice(0, 7);
  const params = await searchParams;
  const asked = parseFilters(params);
  // One month per page (Lunch Money): this month unless you pick another. A search looks through all of them,
  // unless its scope is set to the month on screen (the address keeps that month either way).
  const month = asked.month && asked.month <= thisMonth ? asked.month : thisMonth;
  const filters = asked.q && !asked.inMonth ? { ...asked, month: undefined } : { ...asked, month };
  const span = Array.from({ length: 24 }, (_, i) => addMonths(thisMonth, i - 23));
  const [options, rows, sums, monthRows] = await Promise.all([
    getEntryOptions(userId),
    listTransactions(userId, filters, 1000),
    spendingSums(userId, monthRange(span[0])[0], monthRange(thisMonth)[1]),
    // The header's totals ignore the tab, so they don't change when you switch tabs.
    filters.flow ? listTransactions(userId, { ...filters, flow: undefined }, 1000) : null,
  ]);
  const all = monthRows ?? rows;
  const sumOf = (type: (typeof all)[number]["type"]) => all.reduce((t, r) => t + (r.type === type ? r.amountCents : 0), 0);
  // Spending is already net of paybacks, so Back shows them on their own and Income leaves them out (no double count).
  const back = sumOf("reimbursement");
  const income = sumOf("income");
  const spent = sumOf("expense") - back;
  const firstIdx = span.findIndex((m) => inMonth(sums, m).length > 0);
  // Keep the other filters (tab, account, category…) when the month changes.
  const keep = new URLSearchParams(Object.entries({ flow: filters.flow, account: filters.accountId, category: filters.categoryId,
    subcategory: filters.subcategoryId, event: filters.eventId, chapter: filters.chapterId, q: filters.q, scope: filters.inMonth ? "month" : undefined })
    .filter((e): e is [string, string] => !!e[1])).toString();
  // Smaller on phones so all four numbers fit one row at 390px.
  const num = "text-lg font-semibold tabular-nums max-sm:text-base";
  const totals = (
    <dl className="flex flex-wrap gap-x-6 gap-y-2 text-sm max-sm:gap-x-4">
      <div><dt className="text-muted">Spending</dt><dd className={`amount ${num}`}>{formatCents(spent)}</dd></div>
      {back !== 0 && <div><dt className="text-muted">Back</dt><dd className={`amount ${num} text-back`}>+{formatCents(back)}</dd></div>}
      <div><dt className="text-muted">Income</dt><dd className={`amount ${num} text-back`}>+{formatCents(income)}</dd></div>
      <div><dt className="text-muted">{filters.q ? "Results" : "Transactions"}</dt><dd className={num}>{all.length}</dd></div>
    </dl>
  );

  return (
    // Tabs, filters and months switch in place: the old list stays, dimmed, until the new one fades in (as on Home).
    <Switcher>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        {filters.month ? (
          <MonthPicker key={filters.month} month={filters.month} first={span[Math.max(0, firstIdx)]} last={thisMonth} base="/transactions"
            params={keep} totals={Object.fromEntries(span.map((m) => [m, totalSpent(inMonth(sums, m))]))} />
        ) : (
          <p className="min-w-0 truncate text-lg font-semibold">&ldquo;{filters.q}&rdquo; in all months</p>
        )}
        {/* A search's totals are the totals of its results. */}
        {totals}
      </div>
      <FilterBar filters={filters} month={month} today={today} {...options} />
      {/* key: a new filter remounts the table, which clears any ticked rows and plays its fade-in (Colby, Dec 4) */}
      <div className="switch-dim">
        <TransactionTable key={JSON.stringify(filters)} rows={rows} openId={typeof params.open === "string" ? params.open : undefined} {...options} today={today} />
      </div>
    </Switcher>
  );
}

export default function TransactionsPage({ searchParams }: PageProps<"/transactions">) {
  return (
    <main className="mx-auto w-full max-w-[90rem] px-4 pb-24 pt-8 sm:px-6 lg:px-10">
      <div className="mb-6 flex items-center justify-between gap-3">
        <h1 className="text-3xl font-bold tracking-tight max-[359px]:text-2xl">Transactions</h1>
        <div className="flex gap-1 text-sm font-medium">
          <Link href="/transactions/rules" className="pressable rounded-full px-3 py-2 text-muted hover:bg-line/60 hover:text-ink">Rules</Link>
          <Link href="/transactions/import" className="pressable rounded-full bg-surface px-3.5 py-2 shadow-[inset_0_0_0_1px_var(--line)] hover:shadow-[inset_0_0_0_1px_var(--muted)]">Import</Link>
        </div>
      </div>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-line/50" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
