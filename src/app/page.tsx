import { Suspense } from "react";
import Link from "next/link";
import { monthCategorySums } from "@/db/queries";
import { todayLocal } from "@/lib/dates";
import { requireUserId } from "@/lib/session";
import { spendingByCategory } from "@/lib/spending";
import { CategoryBreakdown } from "./category-breakdown";
import { MonthPicker } from "./month-picker";
import { SignOutButton } from "./sign-out-button";

// Session + DB reads happen per request, so they stream in behind Suspense (Cache Components rule).
async function Dashboard({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  const userId = await requireUserId();
  const today = todayLocal();
  const asked = (await searchParams).month;
  const month = typeof asked === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(asked) ? asked : today.slice(0, 7);
  const rows = spendingByCategory(await monthCategorySums(userId, month));
  return (
    <>
      <MonthPicker month={month} today={today} />
      <div className="mt-6"><CategoryBreakdown month={month} rows={rows} /></div>
    </>
  );
}

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <main className="mx-auto max-w-2xl p-4 sm:p-6">
      <nav className="mb-6 flex items-center justify-end gap-4 text-sm text-zinc-500">
        <Link href="/transactions" className="hover:underline">Transactions</Link>
        <SignOutButton />
      </nav>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-900" />}>
        <Dashboard searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
