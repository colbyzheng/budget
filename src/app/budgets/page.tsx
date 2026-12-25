import { Suspense } from "react";
import { budgetRows } from "@/db/budgets";
import { getEntryOptions, spendingSums } from "@/db/queries";
import { MONTHLY_BUDGET_CENTS } from "@/lib/alerts";
import { daysLeft, limitsFor } from "@/lib/budgets";
import { todayLocal } from "@/lib/dates";
import { monthRange } from "@/lib/filters";
import { formatCents, formatWhole } from "@/lib/money";
import { requireUserId } from "@/lib/session";
import { spendingBy, totalSpent } from "@/lib/spending";
import { Hero } from "../hero";
import { BudgetList } from "./budget-list";
import { MonthMeter } from "./month-meter";

export const metadata = { title: "Budgets · Budget" };

/** The month against the $750 budget (Colby, Dec 18): what's left on top with a bar marked at the $500 warning,
 *  then every category with a limit (spent / limit, edit inline), then those without one. */
async function Budgets() {
  const userId = await requireUserId();
  const today = todayLocal();
  const month = today.slice(0, 7);
  const [{ categories }, sums, rows] = await Promise.all([
    getEntryOptions(userId),
    spendingSums(userId, ...monthRange(month)),
    budgetRows(userId, month),
  ]);
  const spentAll = totalSpent(sums); // every category counts toward the $750, capped or not
  const left = MONTHLY_BUDGET_CENTS - spentAll;
  const spent = new Map(spendingBy(sums, "category").map((s) => [s.id, s.spentCents]));
  const limits = limitsFor(rows, month);
  const list = categories
    .map((c) => ({ ...c, spentCents: spent.get(c.id) ?? 0, limitCents: limits.get(c.id) ?? null }))
    .sort((a, b) => b.spentCents - a.spentCents); // biggest first, like Year
  const over = list.filter((c) => c.limitCents != null && c.spentCents > c.limitCents).length;
  return (
    <>
      <Hero label={left < 0 ? `Over ${formatWhole(MONTHLY_BUDGET_CENTS)}` : `Left of ${formatWhole(MONTHLY_BUDGET_CENTS)}`} cents={Math.abs(left)}
        stats={[{ label: "Spent", value: formatCents(spentAll) }, { label: "Days left", value: daysLeft(today) }, { label: "Over limit", value: over }]} />
      <MonthMeter spentCents={spentAll} />
      <BudgetList categories={list} />
    </>
  );
}

export default function BudgetsPage() {
  return (
    <main className="mx-auto w-full max-w-[90rem] px-4 pb-24 pt-8 sm:px-6 lg:px-10">
      <h1 className="mb-5 text-3xl sm:mb-8 font-bold tracking-tight">Budgets</h1>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-line/50" />}><Budgets /></Suspense>
    </main>
  );
}
