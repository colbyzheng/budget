import { Suspense } from "react";
import { reviewQueue } from "@/db/queries";
import { db } from "@/db";
import { moneyAccount } from "@/db/schema";
import { requireUserId } from "@/lib/session";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { Reviewer } from "./reviewer";

export const metadata = { title: "Review accounts · Budget" };

async function Queue() {
  const userId = await requireUserId();
  const [rows, accounts] = await Promise.all([
    reviewQueue(userId),
    db.select({ id: moneyAccount.id, name: moneyAccount.name, kind: moneyAccount.kind }).from(moneyAccount)
      .where(and(eq(moneyAccount.userId, userId), isNull(moneyAccount.archivedAt), inArray(moneyAccount.kind, ["credit", "checking", "wallet"])))
      .orderBy(moneyAccount.name),
  ]);
  return <Reviewer rows={rows} accounts={accounts} />;
}

export default function ReviewPage() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 pb-24 pt-8 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight">Review accounts</h1>
      <p className="mb-8 mt-2 text-muted">The sheet only said &ldquo;Credit&rdquo; or &ldquo;Debit&rdquo;. Pick the real account for each one; number keys work.</p>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-line/50" />}><Queue /></Suspense>
    </main>
  );
}
