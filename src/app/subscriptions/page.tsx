import { Suspense } from "react";
import { subscriptionData } from "@/db/features";
import { todayLocal } from "@/lib/dates";
import { requireUserId } from "@/lib/session";
import { findSubscriptions, subKey } from "@/lib/subscriptions";
import { SubscriptionList } from "./subscription-list";

export const metadata = { title: "Subscriptions · Budget" };

/** Charges that repeat monthly (Colby's rule in lib/subscriptions.ts), what they cost a month, and when
 *  each comes next. You can add one it missed or remove one it got wrong. */
async function Subscriptions() {
  const userId = await requireUserId();
  const today = todayLocal();
  const since = `${Number(today.slice(0, 4)) - 1}${today.slice(4)}`;
  const { charges, pins } = await subscriptionData(userId, since);
  const subs = findSubscriptions(charges, pins, today);
  // For "Add": anything you've bought that isn't already on the list, newest first.
  const on = new Set(subs.map((s) => s.key));
  const candidates = [...Map.groupBy(charges, (c) => subKey(c.description))]
    .filter(([k, list]) => k && !on.has(k) && list.length >= 1)
    .map(([, list]) => list.sort((a, b) => b.date.localeCompare(a.date))[0])
    .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 40);
  return <SubscriptionList subs={subs} candidates={candidates} />;
}

export default function SubscriptionsPage() {
  return (
    <main className="mx-auto w-full max-w-[90rem] px-4 pb-24 pt-8 sm:px-6 lg:px-10">
      <h1 className="mb-6 text-3xl font-bold tracking-tight">Subscriptions</h1>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-line/50" />}><Subscriptions /></Suspense>
    </main>
  );
}
