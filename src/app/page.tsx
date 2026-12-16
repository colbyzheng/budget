import Link from "next/link";
import { Suspense } from "react";
import { spendingSums } from "@/db/queries";
import { getSettings } from "@/db/settings";
import { listTrips } from "@/db/trips";
import { todayLocal } from "@/lib/dates";
import { monthRange } from "@/lib/filters";
import { requireUserId } from "@/lib/session";
import { formatCents } from "@/lib/money";
import { addMonths, averageDays, cumulativeByDay, dailySpent, daysIn, inMonth, spendingBy, totalSpent, weekdayAverages } from "@/lib/spending";
import { DEFAULT_LAYOUT, parseLayout } from "@/lib/widgets";
import { tripDates } from "./trips/ui";
import { AccountChips } from "./dashboard/account-chips";
import { Calendar } from "./dashboard/calendar";
import { Donut } from "./dashboard/donut";
import { MonthBars } from "./dashboard/month-bars";
import { MonthOverview } from "./dashboard/month-overview";
import { PaceChart, type Comparison } from "./dashboard/pace-chart";
import { card, cardTitle, monthName } from "./dashboard/ui";
import { Weekday } from "./dashboard/weekday";
import { WidgetBoard } from "./dashboard/widget-board";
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
  const [all, settings, trips] = await Promise.all([
    spendingSums(userId, monthRange(span[0])[0], monthRange(thisMonthNow)[1]),
    getSettings(userId),
    listTrips(userId),
  ]);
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

  const categories = spendingBy(inMonth(sums, month), "category");
  const monthEnd = day ? today : `${month}-${daysIn(month)}`; // last day counted for "by day of the week"
  const months = span.slice(Math.max(first, 0));
  const widgets = {
    overview: (
      <MonthOverview month={month} today={day} accountId={picked} categories={categories}
        last={{ month: lastMonth, total: lastDays.at(-1) ?? 0, byToday: day ? lastDays[Math.min(day, lastDays.length) - 1] : null }} />
    ),
    pace: <PaceChart key={`${month}-${picked}`} month={month} days={cumulativeByDay(sums, month)} today={day} comparisons={comparisons} />,
    calendar: <Calendar month={month} days={dailySpent(sums, month)} today={day} />,
    donut: <Donut categories={categories} />,
    weekday: <Weekday averages={weekdayAverages(sums, `${addMonths(month, -2)}-01`, monthEnd)} />,
    months: (
      <MonthBars month={month} accountId={picked} months={months.map((m) => {
        const s = inMonth(sums, m);
        return { month: m, total: totalSpent(s), categories: spendingBy(s, "category") };
      })} />
    ),
    trips: (
      <section className={card}>
        <div className="flex items-baseline justify-between"><h2 className={cardTitle}>Trips</h2>
          <Link href="/trips" className="text-sm text-muted hover:text-ink">All trips</Link></div>
        {trips.length === 0 ? <p className="mt-3 text-sm text-muted">Group a trip&apos;s spending in one place. <Link href="/trips" className="font-medium text-ink underline underline-offset-2">Add a trip</Link></p> : (
          <ul className="mt-3 space-y-1">
            {trips.slice(0, 4).map((t) => (
              <li key={t.id}><Link href={`/trips/${t.id}`} className="pressable -mx-2 flex items-baseline justify-between gap-3 rounded-lg px-2 py-2 hover:bg-line/50">
                <span><span className="font-medium">{t.name}</span><span className="block text-xs text-muted">{tripDates(t.startDate, t.endDate)}</span></span>
                <span className="amount font-medium tabular-nums">{formatCents(t.spentCents)}</span>
              </Link></li>
            ))}
          </ul>
        )}
      </section>
    ),
  };

  return (
    <>
      {/* key: a new month resets the year grid to that month's year */}
      <MonthPicker key={month} month={month} first={months[0] ?? month} last={thisMonthNow} accountId={picked}
        totals={Object.fromEntries(span.map((m) => [m, totalSpent(inMonth(sums, m))]))} />
      <div className="mt-3">
        <AccountChips month={month} accounts={accounts} accountId={picked} allCents={totalSpent(inMonth(all, month))} />
      </div>
      <div className="mt-8">
        <WidgetBoard layout={parseLayout(settings?.homeLayout) ?? DEFAULT_LAYOUT} widgets={widgets} />
      </div>
    </>
  );
}

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <main className="mx-auto w-full max-w-[90rem] px-4 pb-24 pt-8 sm:px-6 lg:px-10">
      <Suspense fallback={<div className="h-[32rem] animate-pulse rounded-2xl bg-line/50" />}>
        <Dashboard searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
