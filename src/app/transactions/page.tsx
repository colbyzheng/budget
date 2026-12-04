import { Suspense } from "react";
import Link from "next/link";
import { getEntryOptions, recentTransactions } from "@/db/queries";
import { todayLocal } from "@/lib/dates";
import { formatCents } from "@/lib/money";
import { requireUserId } from "@/lib/session";
import { EntryForm } from "./entry-form";

export const metadata = { title: "Transactions · Budget" };

type Row = Awaited<ReturnType<typeof recentTransactions>>[number];

// How each type reads in the list (Colby, Dec 4): transfers get an arrow, no sign.
function describe(t: Row) {
  if (t.type === "transfer") return { text: `Transfer: ${t.account} → ${t.toAccount}`, amount: formatCents(t.amountCents), tone: "text-zinc-500" };
  const sign = t.type === "expense" ? "−" : "+";
  const detail = [t.account, t.category].filter(Boolean).join(" · ");
  return {
    text: `${t.description || t.category || t.type} · ${detail}`,
    amount: sign + formatCents(t.amountCents),
    tone: t.type === "expense" ? "" : "text-emerald-600",
  };
}

// Session + DB reads happen per request, so they stream in behind Suspense (Cache Components rule).
async function Content() {
  const userId = await requireUserId();
  const [options, recent] = await Promise.all([getEntryOptions(userId), recentTransactions(userId)]);
  return (
    <>
      <EntryForm {...options} today={todayLocal()} />
      <h2 className="mb-3 mt-10 text-lg font-semibold">Recent</h2>
      {recent.length === 0 && <p className="text-zinc-500">No transactions yet.</p>}
      <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
        {recent.map((t) => {
          const d = describe(t);
          return (
            <li key={t.id} className="flex items-baseline gap-4 py-2 text-sm">
              <span className="w-24 shrink-0 tabular-nums text-zinc-500">{t.date}</span>
              <span className="flex-1 truncate">{d.text}</span>
              <span className={`tabular-nums ${d.tone}`}>{d.amount}</span>
            </li>
          );
        })}
      </ul>
    </>
  );
}

export default function TransactionsPage() {
  return (
    <main className="mx-auto max-w-2xl p-4 sm:p-6">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Transactions</h1>
        <Link href="/" className="text-sm text-zinc-500 hover:underline">Home</Link>
      </div>
      <Suspense fallback={<div className="h-64 animate-pulse rounded bg-zinc-100 dark:bg-zinc-900" />}>
        <Content />
      </Suspense>
    </main>
  );
}
