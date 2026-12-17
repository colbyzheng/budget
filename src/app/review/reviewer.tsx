"use client";
import { useEffect, useState, useTransition } from "react";
import type { ReviewRow } from "@/db/queries";
import { categoryColor } from "@/lib/category-color";
import { formatCents, signedAmount } from "@/lib/money";
import { bulkEditTransactions } from "../transactions/actions";

type Acct = { id: string; name: string; kind: string };
const REWARDS = new Set(["food", "fun", "event/tickets"]); // Savor pays extra on dining and entertainment

/** One row at a time, biggest thing on screen, with the likely account first (Superhuman-style triage).
 *  "Credit" rows: Savor (from July 2026) or BofA Unlimited. "Debit" rows: BofA Checking or a wallet like Venmo.
 *  The guess: a description you've already sorted this session goes where you put it; else Savor for food and fun. */
export function Reviewer({ rows, accounts }: { rows: ReviewRow[]; accounts: Acct[] }) {
  const [queue, setQueue] = useState(rows);
  const [learned, setLearned] = useState<Record<string, string>>({});
  const [done, setDone] = useState<{ row: ReviewRow; from: string }[]>([]);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const row = queue[0];

  const choices = !row ? [] : row.kind === "legacy"
    ? accounts.filter((a) => a.kind === "credit")
    : accounts.filter((a) => a.kind === "checking" || a.kind === "wallet");
  const guess = !row ? undefined
    : learned[row.description.toLowerCase()]
      ?? (row.kind === "legacy"
        ? choices.find((a) => /savor/i.test(a.name) && row.date >= "2026-07-01" && REWARDS.has((row.category ?? "").toLowerCase()))?.id
          ?? choices.find((a) => /unlimited/i.test(a.name))?.id
        : row.accountId);
  const ordered = [...choices].sort((a, b) => Number(b.id === guess) - Number(a.id === guess)); // the guess is key 1

  const pick = (accountId: string) => {
    if (!row || pending) return;
    setQueue((q) => q.slice(1)); // move on at once; the save catches up
    setLearned((l) => ({ ...l, [row.description.toLowerCase()]: accountId }));
    start(async () => {
      const r = await bulkEditTransactions([row.id], { accountId });
      if (r?.ok) { setDone((d) => [...d, { row, from: row.accountId }]); setError(""); }
      else { setQueue((q) => [row, ...q]); setError(r?.message ?? "Couldn't save."); }
    });
  };
  const undo = () => {
    const last = done.at(-1);
    if (!last) return;
    setDone((d) => d.slice(0, -1));
    setQueue((q) => [last.row, ...q]);
    start(async () => { await bulkEditTransactions([last.row.id], { accountId: last.from }); });
  };
  const skip = () => setQueue((q) => (q.length > 1 ? [...q.slice(1), q[0]] : q));

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      // Not while typing (the Add panel can be open on this page) or with a modifier.
      const t = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || t.closest("input, select, textarea, dialog[open]")) return;
      const n = Number(e.key);
      if (n >= 1 && n <= ordered.length) pick(ordered[n - 1].id);
      if (e.key === "s") skip();
      if (e.key === "z") undo();
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  });

  if (!row) return (
    <div className="rounded-2xl border border-line bg-surface p-10 text-center">
      <p className="text-lg font-semibold">All sorted.</p>
      <p className="mt-1 text-muted">{done.length ? `${done.length} transaction(s) moved to their real account.` : "Nothing left to review."}</p>
    </div>
  );
  const total = rows.length, left = queue.length;
  return (
    <div>
      <div className="mb-3 flex items-center justify-between text-sm text-muted">
        <span>{total - left + 1} of {total}</span>
        <span className="flex gap-1">
          <button type="button" onClick={skip} className="rounded-full px-3 py-1 hover:bg-line/60 hover:text-ink">Skip <kbd className="text-xs">S</kbd></button>
          <button type="button" onClick={undo} disabled={!done.length} className="rounded-full px-3 py-1 hover:bg-line/60 hover:text-ink disabled:opacity-40">Undo <kbd className="text-xs">Z</kbd></button>
        </span>
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-line"><div className="h-full bg-ink transition-[width] duration-300" style={{ width: `${((total - left) / total) * 100}%` }} /></div>

      <div key={row.id} className="mt-6 animate-[reveal_250ms_ease-out] rounded-3xl border border-line bg-surface p-6 sm:p-8">
        <p className="text-sm text-muted">{new Date(`${row.date}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "short", month: "long", day: "numeric", timeZone: "UTC" })} · the sheet said {row.kind === "legacy" ? "Credit" : "Debit"}</p>
        <p className="mt-3 text-2xl font-semibold">{row.description || row.type}</p>
        <p className="amount mt-1 text-4xl font-bold tracking-tight tabular-nums">{signedAmount(row.type, row.amountCents)}</p>
        {row.category && <p className="mt-2 flex items-center gap-2 text-sm text-muted"><span className="size-2.5 rounded-full" style={{ background: categoryColor(row.category) }} />{row.category}</p>}
        <div className="mt-6 grid gap-2 sm:grid-cols-2">
          {ordered.map((a, i) => (
            <button key={a.id} type="button" onClick={() => pick(a.id)}
              className={`pressable flex h-14 items-center gap-3 rounded-2xl px-4 text-left font-medium ${i === 0 ? "bg-ink text-canvas" : "bg-line/50 hover:bg-line"}`}>
              <kbd className={`flex size-7 items-center justify-center rounded-lg text-sm ${i === 0 ? "bg-canvas/15" : "bg-surface"}`}>{i + 1}</kbd>
              {a.name}{a.id === row.accountId && row.kind !== "legacy" && <span className="text-xs opacity-60">(keep)</span>}
            </button>
          ))}
        </div>
      </div>
      {error && <p role="status" className="mt-3 text-sm text-[var(--danger)]">{error}</p>}
      <p className="mt-4 text-center text-xs text-muted">{formatCents(queue.reduce((t, r) => t + r.amountCents, 0))} across {left} left to sort</p>
    </div>
  );
}
