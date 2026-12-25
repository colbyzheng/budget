import { cookies } from "next/headers";
import { Suspense } from "react";
import { budgetRows } from "@/db/budgets";
import { spendingSums } from "@/db/queries";
import { getSettings } from "@/db/settings";
import { listGroups } from "@/db/groups";
import { listCategories, reviewRows } from "@/db/ingest";
import { limitsFor } from "@/lib/budgets";
import { todayLocal } from "@/lib/dates";
import { monthRange } from "@/lib/filters";
import { requireUserId } from "@/lib/session";
import { addMonths, averageDays, cumulativeByDay, dailySpent, daysIn, inMonth, spendingBy, totalSpent, weekdayAverages } from "@/lib/spending";
import { DEFAULT_LAYOUT, parseLayout } from "@/lib/widgets";
import { AccountChips } from "../dashboard/account-chips";
import { Calendar } from "../dashboard/calendar";
import { Donut } from "../dashboard/donut";
import { MonthBars } from "../dashboard/month-bars";
import { MonthOverview } from "../dashboard/month-overview";
import { ReviewList } from "../dashboard/review-list";
import { PaceChart, type Comparison } from "../dashboard/pace-chart";
import { BANNER_COOKIE, listed, monthName } from "../dashboard/ui";
import { Switcher } from "../dashboard/switcher";
import { Weekday } from "../dashboard/weekday";
import { EventsWidget } from "../dashboard/events-widget";
import { WidgetBoard } from "../dashboard/widget-board";
import { MonthPicker } from "../month-picker";
import { SpendBanner } from "../spend-banner";
import { HomeSkeleton, pageFrame } from "../skeletons";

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
  const [all, settings, events, budgets, jar, review, categoryList] = await Promise.all([
    spendingSums(userId, monthRange(span[0])[0], monthRange(thisMonthNow)[1]),
    getSettings(userId),
    listGroups(userId, "event"),
    budgetRows(userId, month),
    cookies(),
    reviewRows(userId),
    listCategories(userId),
  ]);
  // Chips keep one order across months (most used over the two years first), so each stays where your thumb expects it.
  const rank = spendingBy(all, "account").map((a) => a.id);
  const accounts = spendingBy(inMonth(all, month), "account").sort((a, b) => rank.indexOf(a.id) - rank.indexOf(b.id));
  const accountId = one(params.account);
  const picked = accountId && all.some((s) => s.accountId === accountId) ? accountId : undefined;
  const sums = picked ? all.filter((s) => s.accountId === picked) : all; // an account chip narrows every view below

  const first = span.findIndex((m) => m === month || inMonth(sums, m).length > 0); // skip empty months before any data
  const day = month === thisMonthNow ? Number(today.slice(8, 10)) : null;
  const lastDays = cumulativeByDay(sums, lastMonth);

  // Pace compares with the average running total of the last 1, 3, 6 or 12 months, using the months that have data
  // (history starts April 2026, so 1Y averages fewer for now). A period with no data stays in the control, disabled.
  const has = (m: string) => inMonth(sums, m).length > 0;
  const comparisons: Comparison[] = ([[1, "1M"], [3, "3M"], [6, "6M"], [12, "1Y"]] as const).map(([n, label]) => {
    const months = Array.from({ length: n }, (_, i) => addMonths(month, -1 - i)).filter(has);
    return { id: label, label, short: n === 1 ? monthName(lastMonth, true) : `${n === 12 ? "1-yr" : `${n}-mo`} avg`,
      days: months.length ? averageDays(months.map((m) => cumulativeByDay(sums, m))) : [] };
  });

  const categories = spendingBy(inMonth(sums, month), "category");
  const monthEnd = day ? today : `${month}-${daysIn(month)}`; // last day counted for "by day of the week"
  const months = span.slice(Math.max(first, 0));
  // Room for the longest category list of any month, so switching months or accounts never changes the page height.
  const rows = Math.max(1, ...span.map((m) => listed(spendingBy(inMonth(all, m), "category")).length));
  const widgets = {
    overview: (
      <MonthOverview month={month} today={day} accountId={picked} categories={categories} rows={rows}
        limits={picked ? undefined : Object.fromEntries(limitsFor(budgets, month))}
        last={{ month: lastMonth, total: lastDays.at(-1) ?? 0, byToday: day ? lastDays[Math.min(day, lastDays.length) - 1] : null }} />
    ),
    pace: <PaceChart key={`${month}-${picked}`} month={month} days={cumulativeByDay(sums, month)} today={day} comparisons={comparisons} />,
    calendar: (
      <Calendar month={month} today={day} days={dailySpent(sums, month).map((cents, i) => ({
        cents, categories: spendingBy(sums.filter((s) => s.date === `${month}-${String(i + 1).padStart(2, "0")}`), "category"),
      }))} />
    ),
    donut: <Donut categories={categories} rows={rows} />,
    weekday: <Weekday averages={weekdayAverages(sums, `${addMonths(month, -2)}-01`, monthEnd)} />,
    months: (
      <MonthBars month={month} accountId={picked} months={months.map((m) => {
        const s = inMonth(sums, m);
        return { month: m, total: totalSpent(s), categories: spendingBy(s, "category") };
      })} />
    ),
    events: <EventsWidget events={events} today={today} />,
  };

  return (
    <Switcher>
      {/* The warning is about this month across every account, so it ignores the chip and the month picked: it stays put
          while you look back at other months (no 78px jump), until × closes it for the day. */}
      {jar.get(BANNER_COOKIE)?.value !== today && <SpendBanner totalCents={totalSpent(inMonth(all, thisMonthNow))} today={today} />}
      {/* key: a new month resets the year grid to that month's year */}
      <MonthPicker key={month} month={month} first={months[0] ?? month} last={thisMonthNow} accountId={picked}
        totals={Object.fromEntries(span.map((m) => [m, totalSpent(inMonth(sums, m))]))} />
      <div className="mt-3">
        <AccountChips month={month} accounts={accounts} accountId={picked} allCents={totalSpent(inMonth(all, month))} />
      </div>
      {/* Auto-added purchases waiting for a category: about now, so no month or chip hides them. key: a refresh after
          filing one starts the list clean. */}
      <ReviewList key={review.map((r) => r.id).join()} rows={review} categories={categoryList} />
      <div className="switch-dim mt-8">
        <WidgetBoard layout={parseLayout(settings?.homeLayout) ?? DEFAULT_LAYOUT} widgets={widgets} />
      </div>
    </Switcher>
  );
}

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <main className={pageFrame}>
      <Suspense fallback={<HomeSkeleton />}>
        <Dashboard searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
