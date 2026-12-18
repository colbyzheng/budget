import Link from "next/link";
import { Suspense } from "react";
import { getEntryOptions } from "@/db/queries";
import { requireUserId } from "@/lib/session";
import { Importer } from "./importer";

export const metadata = { title: "Import · Budget" };

async function Load() {
  const { accounts, categories } = await getEntryOptions(await requireUserId());
  return <Importer accounts={accounts} categories={categories} />;
}

export default function ImportPage() {
  return (
    <main className="mx-auto w-full max-w-[90rem] px-4 pb-24 pt-8 sm:px-6 lg:px-10">
      <Link href="/transactions" className="pressable -ml-2 inline-flex rounded-full px-2 py-1 text-sm text-muted hover:text-ink">‹ Transactions</Link>
      <h1 className="mb-6 mt-2 text-3xl font-bold tracking-tight">Import</h1>
      <Suspense fallback={<div className="h-40 animate-pulse rounded-2xl bg-line/50" />}><Load /></Suspense>
    </main>
  );
}
