import { Suspense } from "react";
import { spendingSums } from "@/db/queries";
import { todayLocal } from "@/lib/dates";
import { monthRange } from "@/lib/filters";
import { requireUserId } from "@/lib/session";
import { addMonths, averageDays, cumulativeByDay, inMonth, spendingBy, totalSpent } from "@/lib/spending";
import { AccountChips } from "./dashboard/account-chips";
import { MonthBars } from "./dashboard/month-bars";
import { MonthOverview } from "./dashboard/month-overview";
import { PaceChart, type Comparison } from "./dashboard/pace-chart";
import { monthName } from "./dashboard/ui";
import { MonthPicker } from "./month-picker";

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

// Session + DB reads happen per request, so they stream in behind Suspense (Cache Components rule).
async function Dashboard({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  const userId = await requireUserId();
  const today = todayLocal();
  const params = await searchParams;
  const asked = one(params.month);
  const month = asked && /^\d{4}-(0[1-9]|1[0-2])$/.test(asked) ? asked : today.slice(0, 7);
  const lastMonth = addMonths(month, -1);
  const thisMonthNow = today.slice(0, 7);
  const span = Array.from({ length: 24 }, (_, i) => addMonths(thisMonthNow, i - 23)); // the month picker's range

  // One query covers the two years; everything below is cut from it.
  const all = await spendingSums(userId, monthRange(span[0])[0], monthRange(thisMonthNow)[1]);
  const accounts = spendingBy(inMonth(all, month), "account");
  const accountId = one(params.account);
  const picked = accountId && all.some((s) => s.accountId === accountId) ? accountId : undefined;
  const sums = picked ? all.filter((s) => s.accountId === picked) : all; // an account chip narrows every view below

  const first = span.findIndex((m) => m === month || inMonth(sums, m).length > 0); // skip empty months before any data
  const day = month === thisMonthNow ? Number(today.slice(8, 10)) : null;
  const lastDays = cumulativeByDay(sums, lastMonth);

  // What Pace can compare with: only periods that have data (history starts April 2026).
  const has = (m: string) => inMonth(sums, m).length > 0;
  const prior3 = [1, 2, 3].map((n) => addMonths(month, -n));
  const yearAgo = addMonths(month, -12);
  const comparisons: Comparison[] = [
    has(lastMonth) && { id: "last", label: monthName(lastMonth), short: monthName(lastMonth, true), days: lastDays },
    prior3.every(has) && { id: "avg3", label: "3-month avg", short: "3-mo avg", days: averageDays(prior3.map((m) => cumulativeByDay(sums, m))) },
    has(yearAgo) && { id: "year", label: `${monthName(yearAgo, true)} ${yearAgo.slice(0, 4)}`, short: `${monthName(yearAgo, true)} ${yearAgo.slice(2, 4)}`, days: cumulativeByDay(sums, yearAgo) },
  ].filter((c): c is Comparison => !!c);

  return (
    <>
      {/* key: a new month (e.g. picked from the bars) resets the dropdown to match */}
      <MonthPicker key={month} month={month} today={today} accountId={picked} />
      <div className="mt-3">
        <AccountChips month={month} accounts={accounts} accountId={picked} allCents={totalSpent(inMonth(all, month))} />
      </div>
      <div className="mt-8">
        <MonthOverview month={month} today={day} accountId={picked} categories={spendingBy(inMonth(sums, month), "category")}
          last={{ month: lastMonth, total: lastDays.at(-1) ?? 0, byToday: day ? lastDays[Math.min(day, lastDays.length) - 1] : null }} />
      </div>
      <div className="mt-12 grid grid-cols-[minmax(0,1fr)] gap-4">{/* minmax: the wide bar row scrolls inside its card instead of widening the page */}
        <PaceChart key={`${month}-${picked}`} month={month} days={cumulativeByDay(sums, month)} today={day} comparisons={comparisons} />
        <MonthBars month={month} accountId={picked} months={span.slice(Math.max(first, 0)).map((m) => {
          const s = inMonth(sums, m);
          return { month: m, total: totalSpent(s), categories: spendingBy(s, "category") };
        })} />
      </div>
    </>
  );
}

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <main className="mx-auto w-full max-w-4xl px-4 pb-24 pt-8 sm:px-6">
      <Suspense fallback={<div className="h-[32rem] animate-pulse rounded-2xl bg-line/50" />}>
        <Dashboard searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
