import { Suspense } from "react";
import Link from "next/link";
import { spendingSums } from "@/db/queries";
import { todayLocal } from "@/lib/dates";
import { monthRange } from "@/lib/filters";
import { requireUserId } from "@/lib/session";
import { addMonths, cumulativeByDay, inMonth, spendingBy, totalSpent } from "@/lib/spending";
import { ByAccount } from "./dashboard/by-account";
import { MonthOverview } from "./dashboard/month-overview";
import { PaceChart } from "./dashboard/pace-chart";
import { MonthBars } from "./dashboard/month-bars";
import { MonthPicker } from "./month-picker";
import { HideAmounts } from "./hide-amounts";
import { SignOutButton } from "./sign-out-button";

// Session + DB reads happen per request, so they stream in behind Suspense (Cache Components rule).
async function Dashboard({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  const userId = await requireUserId();
  const today = todayLocal();
  const asked = (await searchParams).month;
  const month = typeof asked === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(asked) ? asked : today.slice(0, 7);
  const lastMonth = addMonths(month, -1);
  const thisMonthNow = today.slice(0, 7);
  const span = Array.from({ length: 24 }, (_, i) => addMonths(thisMonthNow, i - 23)); // the month picker's range

  // One query covers the two years; everything below is cut from it.
  const sums = await spendingSums(userId, monthRange(span[0])[0], monthRange(thisMonthNow)[1]);
  const first = span.findIndex((m) => m === month || inMonth(sums, m).length > 0); // skip empty months before any data
  const thisMonth = inMonth(sums, month);
  const day = month === thisMonthNow ? Number(today.slice(8, 10)) : null;
  const lastDays = cumulativeByDay(sums, lastMonth);

  return (
    <>
      {/* key: a new month (e.g. picked from the six-month bars) resets the dropdown to match */}
      <MonthPicker key={month} month={month} today={today} />
      <div className="mt-4">
        <MonthOverview month={month} today={day} categories={spendingBy(thisMonth, "category")}
          last={{ month: lastMonth, total: lastDays.at(-1) ?? 0, byToday: day ? lastDays[Math.min(day, lastDays.length) - 1] : null }} />
      </div>
      <div className="mt-12 grid gap-4 lg:grid-cols-2">
        <div className="lg:col-span-2">
          <PaceChart month={month} lastMonth={lastMonth} days={cumulativeByDay(sums, month)} lastDays={lastDays} today={day} />
        </div>
        <MonthBars month={month} months={span.slice(Math.max(first, 0)).map((m) => {
          const s = inMonth(sums, m);
          return { month: m, total: totalSpent(s), categories: spendingBy(s, "category") };
        })} />
        <ByAccount accounts={spendingBy(thisMonth, "account")} />
      </div>
    </>
  );
}

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <main className="mx-auto w-full max-w-4xl px-4 pb-24 pt-5 sm:px-6">
      <nav className="mb-10 flex items-center justify-between text-sm">
        <span className="text-lg font-bold tracking-tight">Budget</span>
        <span className="flex items-center gap-1 text-muted">
          <HideAmounts />
          <Link href="/transactions" className="pressable rounded-full px-3 py-2 hover:bg-surface hover:text-ink">Transactions</Link>
          <SignOutButton />
        </span>
      </nav>
      <Suspense fallback={<div className="h-[32rem] animate-pulse rounded-2xl bg-line/50" />}>
        <Dashboard searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
