import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getEntryOptions, listTransactions, spendingSums } from "@/db/queries";
import { categoryColor } from "@/lib/category-color";
import { todayLocal } from "@/lib/dates";
import { monthRange } from "@/lib/filters";
import { formatCents } from "@/lib/money";
import { requireUserId } from "@/lib/session";
import { addMonths, cumulativeByDay, inMonth, spendingBy, totalSpent } from "@/lib/spending";
import { MonthBars } from "../../dashboard/month-bars";
import { PaceChart } from "../../dashboard/pace-chart";
import { monthName, splitCents } from "../../dashboard/ui";
import { MonthPicker } from "../../month-picker";
import { TransactionTable } from "../../transactions/transaction-table";

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

/** One category across months (Colby, Dec 17): how this month compares, then, scrolling down, every
 *  transaction in it this month (editable, same table as Transactions). */
async function Category({ params, searchParams }: PageProps<"/categories/[id]">) {
  const userId = await requireUserId();
  const { id } = await params;
  const q = await searchParams;
  const today = todayLocal();
  const thisMonth = today.slice(0, 7);
  const asked = one(q.month);
  const month = asked && /^\d{4}-(0[1-9]|1[0-2])$/.test(asked) && asked <= thisMonth ? asked : thisMonth;
  const accountId = one(q.account);
  const span = Array.from({ length: 24 }, (_, i) => addMonths(thisMonth, i - 23));

  const [all, options, rows] = await Promise.all([
    spendingSums(userId, monthRange(span[0])[0], monthRange(thisMonth)[1]),
    getEntryOptions(userId),
    listTransactions(userId, { month, categoryId: id, accountId }, 500),
  ]);
  const category = options.categories.find((c) => c.id === id);
  if (!category) notFound();
  const sums = all.filter((s) => s.categoryId === id && (!accountId || s.accountId === accountId));
  const firstIdx = span.findIndex((m) => inMonth(sums, m).length > 0);
  const months = span.slice(Math.max(0, firstIdx));
  const spent = totalSpent(inMonth(sums, month));
  const last = addMonths(month, -1);
  const lastSpent = totalSpent(inMonth(sums, last));
  const avg = Math.round(months.filter((m) => m < month).slice(-3).reduce((t, m) => t + totalSpent(inMonth(sums, m)), 0) / Math.max(1, Math.min(3, months.filter((m) => m < month).length)));
  const day = month === thisMonth ? Number(today.slice(8, 10)) : null;
  const [dollars, cents] = splitCents(Math.abs(spent));
  const color = categoryColor(category.name);
  const base = `/categories/${id}`;

  return (
    <>
      <MonthPicker key={month} month={month} first={months[0] ?? month} last={thisMonth} accountId={accountId} base={base}
        totals={Object.fromEntries(span.map((m) => [m, totalSpent(inMonth(sums, m))]))} />
      <div className="mt-6 flex flex-wrap items-end gap-x-14 gap-y-4">
        <div>
          <p className="flex items-center gap-2 text-sm font-medium text-muted"><span className="size-2.5 rounded-full" style={{ background: color }} />{category.name}</p>
          <p className="amount text-[clamp(3rem,9vw,4.5rem)] font-bold leading-none tracking-[-0.035em]">
            {dollars}<span className="text-[0.45em] font-semibold tracking-normal text-muted">{cents}</span>
          </p>
        </div>
        <dl className="flex gap-8 pb-2 text-sm">
          <div><dt className="text-muted">{monthName(last)}</dt><dd className="amount text-lg font-semibold tabular-nums">{formatCents(lastSpent)}</dd></div>
          <div><dt className="text-muted">3-month average</dt><dd className="amount text-lg font-semibold tabular-nums">{formatCents(avg)}</dd></div>
        </dl>
      </div>

      <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
        <MonthBars month={month} accountId={accountId} base={base} title={`${category.name}, month by month`}
          months={months.map((m) => { const s = inMonth(sums, m); return { month: m, total: totalSpent(s), categories: spendingBy(s, "category") }; })} />
        <PaceChart key={month} month={month} days={cumulativeByDay(sums, month)} today={day}
          comparisons={inMonth(sums, last).length ? [{ id: "last", label: monthName(last), short: monthName(last, true), days: cumulativeByDay(sums, last) }] : []} />
      </div>

      {/* Scroll down: the transactions behind the number, revealed row by row. */}
      <h2 className="mb-3 mt-14 w-fit rounded-full bg-surface/85 px-4 py-1.5 text-lg font-semibold backdrop-blur">{rows.length} in {monthName(month)}</h2>
      <TransactionTable key={`${month}-${accountId}`} rows={rows} {...options} today={today} />
    </>
  );
}

export default function CategoryPage(props: PageProps<"/categories/[id]">) {
  return (
    <main className="mx-auto w-full max-w-[90rem] px-4 pb-24 pt-8 sm:px-6 lg:px-10">
      <Link href="/" className="pressable -ml-2 mb-2 inline-flex rounded-full px-2 py-1 text-sm text-muted hover:text-ink">‹ Home</Link>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-line/50" />}><Category {...props} /></Suspense>
    </main>
  );
}
