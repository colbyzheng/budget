import { Suspense } from "react";
import Link from "next/link";
import { getEntryOptions, listTransactions, reviewQueue } from "@/db/queries";
import { todayLocal } from "@/lib/dates";
import { parseFilters } from "@/lib/filters";
import { requireUserId } from "@/lib/session";
import { FilterBar } from "./filter-bar";
import { TransactionTable } from "./transaction-table";

export const metadata = { title: "Transactions · Budget" };

// Session + DB reads happen per request, so they stream in behind Suspense (Cache Components rule).
async function Content({ searchParams }: { searchParams: PageProps<"/transactions">["searchParams"] }) {
  const userId = await requireUserId();
  const filters = parseFilters(await searchParams);
  const [options, rows, toReview] = await Promise.all([getEntryOptions(userId), listTransactions(userId, filters), reviewQueue(userId)]);
  const today = todayLocal();
  return (
    <>
      {toReview.length > 0 && (
        <Link href="/review" className="pressable mb-4 flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-sm hover:border-muted/50">
          <span><span className="font-semibold">{toReview.length} transactions</span> <span className="text-muted">only say &ldquo;Credit&rdquo; or &ldquo;Debit&rdquo;. Sort them into real accounts.</span></span>
          <span className="shrink-0 font-medium">Review ›</span>
        </Link>
      )}
      <FilterBar filters={filters} today={today} {...options} />
      {/* key: a new filter remounts the table, which clears any ticked rows (Colby, Dec 4) */}
      <TransactionTable key={JSON.stringify(filters)} rows={rows} {...options} today={today} />
    </>
  );
}

export default function TransactionsPage({ searchParams }: PageProps<"/transactions">) {
  return (
    <main className="mx-auto w-full max-w-[90rem] px-4 pb-24 pt-8 sm:px-6 lg:px-10">
      <h1 className="mb-6 text-3xl font-bold tracking-tight">Transactions</h1>
      <Suspense fallback={<div className="h-64 animate-pulse rounded bg-zinc-100 dark:bg-zinc-900" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
