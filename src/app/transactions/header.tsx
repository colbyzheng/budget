import Link from "next/link";

/** Title row of /transactions; loading.tsx shows it too, so only the content below is a placeholder. */
export function TransactionsHeader() {
  return (
    <div className="mb-6 flex items-center justify-between gap-3">
      <h1 className="text-3xl font-bold tracking-tight max-[359px]:text-2xl">Transactions</h1>
      <div className="flex gap-1 text-sm font-medium">
        <Link href="/transactions/rules" className="pressable rounded-full px-3 py-2 text-muted hover:bg-line/60 hover:text-ink">Rules</Link>
        <Link href="/transactions/import" className="pressable rounded-full bg-surface px-3.5 py-2 shadow-[inset_0_0_0_1px_var(--line)] hover:shadow-[inset_0_0_0_1px_var(--muted)]">Import</Link>
      </div>
    </div>
  );
}
