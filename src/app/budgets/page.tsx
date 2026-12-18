import { Suspense } from "react";
import { budgetRows } from "@/db/budgets";
import { getEntryOptions, spendingSums } from "@/db/queries";
import { limitsFor } from "@/lib/budgets";
import { todayLocal } from "@/lib/dates";
import { monthRange } from "@/lib/filters";
import { requireUserId } from "@/lib/session";
import { spendingBy } from "@/lib/spending";
import { monthName } from "../dashboard/ui";
import { BudgetList } from "./budget-list";

export const metadata = { title: "Budgets · Budget" };

/** Every category with this month's net spending, its limit (edit inline) and what's left. */
async function Budgets() {
  const userId = await requireUserId();
  const month = todayLocal().slice(0, 7);
  const [{ categories }, sums, rows] = await Promise.all([
    getEntryOptions(userId),
    spendingSums(userId, ...monthRange(month)),
    budgetRows(userId, month),
  ]);
  const spent = new Map(spendingBy(sums, "category").map((s) => [s.id, s.spentCents]));
  const limits = limitsFor(rows, month);
  const list = categories
    .map((c) => ({ ...c, spentCents: spent.get(c.id) ?? 0, limitCents: limits.get(c.id) ?? null }))
    .sort((a, b) => b.spentCents - a.spentCents); // biggest first, like Home
  return <BudgetList month={monthName(month)} categories={list} />;
}

export default function BudgetsPage() {
  return (
    <main className="mx-auto w-full max-w-[90rem] px-4 pb-24 pt-8 sm:px-6 lg:px-10">
      <h1 className="mb-6 text-3xl font-bold tracking-tight">Budgets</h1>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-line/50" />}><Budgets /></Suspense>
    </main>
  );
}
