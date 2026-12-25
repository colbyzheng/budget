import { BackLink } from "../../back-link";
import { Suspense } from "react";
import { listRules } from "@/db/features";
import { getEntryOptions } from "@/db/queries";
import { requireUserId } from "@/lib/session";
import { RuleEditor } from "./rule-editor";

export const metadata = { title: "Rules · Budget" };

async function Rules() {
  const userId = await requireUserId();
  const [rules, { categories }] = await Promise.all([listRules(userId), getEntryOptions(userId)]);
  return <RuleEditor rules={rules} categories={categories} />;
}

export default function RulesPage() {
  return (
    <main className="mx-auto w-full max-w-[90rem] px-4 pb-24 pt-8 sm:px-6 lg:px-10">
      <BackLink href="/transactions">Transactions</BackLink>
      <h1 className="mb-6 mt-2 text-3xl font-bold tracking-tight">Rules</h1>
      <Suspense fallback={<div className="h-40 animate-pulse rounded-2xl bg-line/50" />}><Rules /></Suspense>
    </main>
  );
}
