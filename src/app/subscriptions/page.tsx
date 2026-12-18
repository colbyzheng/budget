import { Suspense } from "react";
import { subscriptionData } from "@/db/features";
import { spendingSums } from "@/db/queries";
import { safeToSpend } from "@/lib/budgets";
import { todayLocal } from "@/lib/dates";
import { monthRange } from "@/lib/filters";
import { requireUserId } from "@/lib/session";
import { totalSpent } from "@/lib/spending";
import { findSubscriptions, subKey } from "@/lib/subscriptions";
import { SubscriptionList } from "./subscription-list";

export const metadata = { title: "Subscriptions · Budget" };

/** Charges that repeat monthly (Colby's rule in lib/subscriptions.ts), what they cost a month, and when
 *  each comes next. You can add one it missed or remove one it got wrong. */
async function Subscriptions() {
  const userId = await requireUserId();
  const today = todayLocal();
  const since = `${Number(today.slice(0, 4)) - 1}${today.slice(4)}`;
  const month = today.slice(0, 7);
  const [{ charges, pins }, sums] = await Promise.all([subscriptionData(userId, since), spendingSums(userId, ...monthRange(month))]);
  const subs = findSubscriptions(charges, pins, today);
  // Safe to spend (Colby, Dec 18): what the $750 leaves after this month's spending and the subscriptions still to come.
  // "Due" ones (expected in the last few days, not posted yet) still count; "late" ones are likely cancelled.
  const due = subs.filter((s) => s.status !== "late" && s.next.startsWith(month)).reduce((t, s) => t + s.cents, 0);
  const safe = safeToSpend(totalSpent(sums), due, today);
  // For "Add": anything you've bought that isn't already on the list, newest first.
  const on = new Set(subs.map((s) => s.key));
  const candidates = [...Map.groupBy(charges, (c) => subKey(c.description))]
    .filter(([k, list]) => k && !on.has(k) && list.length >= 1)
    .map(([, list]) => list.sort((a, b) => b.date.localeCompare(a.date))[0])
    .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 40);
  return <SubscriptionList subs={subs} candidates={candidates} safe={safe} />;
}

export default function SubscriptionsPage() {
  return (
    <main className="mx-auto w-full max-w-[90rem] px-4 pb-24 pt-8 sm:px-6 lg:px-10">
      <Suspense fallback={<><h1 className="mb-8 text-3xl font-bold tracking-tight">Subscriptions</h1><div className="h-64 animate-pulse rounded-2xl bg-line/50" /></>}><Subscriptions /></Suspense>
    </main>
  );
}
