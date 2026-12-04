import { Suspense } from "react";
import Link from "next/link";
import { getEntryOptions, listTransactions } from "@/db/queries";
import { todayLocal } from "@/lib/dates";
import { parseFilters } from "@/lib/filters";
import { requireUserId } from "@/lib/session";
import { EntryForm } from "./entry-form";
import { FilterBar } from "./filter-bar";
import { TransactionTable } from "./transaction-table";

export const metadata = { title: "Transactions · Budget" };

// Session + DB reads happen per request, so they stream in behind Suspense (Cache Components rule).
async function Content({ searchParams }: { searchParams: PageProps<"/transactions">["searchParams"] }) {
  const userId = await requireUserId();
  const filters = parseFilters(await searchParams);
  const [options, rows] = await Promise.all([getEntryOptions(userId), listTransactions(userId, filters)]);
  const today = todayLocal();
  return (
    <>
      <EntryForm {...options} today={today} />
      <h2 className="mb-1 mt-10 text-lg font-semibold">All transactions</h2>
      <FilterBar filters={filters} {...options} />
      {/* key: a new filter remounts the table, which clears any ticked rows (Colby, Dec 4) */}
      <TransactionTable key={JSON.stringify(filters)} rows={rows} {...options} today={today} />
    </>
  );
}

export default function TransactionsPage({ searchParams }: PageProps<"/transactions">) {
  return (
    <main className="mx-auto max-w-4xl p-4 sm:p-6">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Transactions</h1>
        <Link href="/" className="text-sm text-zinc-500 hover:underline">Home</Link>
      </div>
      <Suspense fallback={<div className="h-64 animate-pulse rounded bg-zinc-100 dark:bg-zinc-900" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
