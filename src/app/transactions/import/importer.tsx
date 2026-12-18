"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { parseBankCsv } from "@/lib/bank-import";
import { formatCents } from "@/lib/money";
import { card } from "../../dashboard/ui";
import { commitImport, previewImport, type Preview } from "./actions";

type Opt = { id: string; name: string };
const field = "h-11 rounded-xl bg-surface px-3 text-base shadow-[inset_0_0_0_1px_var(--line)] outline-none focus:shadow-[inset_0_0_0_1.5px_var(--ink)]";
const TYPES = { expense: "Spent", reimbursement: "Paid back", income: "Income" } as const;
const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

/** Pick the account, drop its CSV. The file is read here in the browser; only its rows go to the server, which
 *  says which are new. Tick, fix any category, Add. */
export function Importer({ accounts, categories }: { accounts: Opt[]; categories: Opt[] }) {
  const [accountId, setAccountId] = useState("");
  const [rows, setRows] = useState<Preview[] | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const edit = (i: number, patch: Partial<Preview>) => setRows((old) => old!.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  function read(file: File) {
    setMessage(null);
    start(async () => {
      const parsed = parseBankCsv(await file.text());
      if (!parsed) return setMessage({ ok: false, text: "Couldn't find Date and Amount columns. Export a CSV from your bank's website." });
      const result = await previewImport(accountId, parsed);
      if ("error" in result) return setMessage({ ok: false, text: result.error });
      setRows(result);
      if (!result.length) setMessage({ ok: true, text: "Everything in that file is already here." });
    });
  }
  const picked = rows?.filter((r) => r.pick) ?? [];
  const missing = picked.filter((r) => r.type === "expense" && !r.categoryId).length;
  function add() {
    start(async () => {
      const res = await commitImport(accountId, picked.map((r) => ({ date: r.date, description: r.description, amountCents: Math.abs(r.cents), type: r.type, categoryId: r.categoryId })));
      setMessage({ ok: res.ok, text: res.message });
      if (res.ok) setRows(null);
    });
  }

  return (
    <>
      <section className={`${card} flex flex-wrap items-end gap-3`}>
        <label className="flex min-w-48 flex-1 flex-col gap-1.5 text-[13px] font-medium text-muted sm:max-w-sm">Account
          <select value={accountId} onChange={(e) => { setAccountId(e.target.value); setRows(null); }} className={`${field} has-[option[value='']:checked]:text-muted`}>
            <option value="" disabled>Choose account</option>
            {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select></label>
        <label className={`flex h-11 cursor-pointer items-center rounded-xl px-5 font-semibold ${accountId ? "bg-ink text-canvas" : "pointer-events-none bg-line text-muted"}`}>
          {pending && !rows ? "Reading…" : "Choose CSV"}
          <input type="file" accept=".csv,text/csv" className="sr-only" disabled={!accountId}
            onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) read(f); }} />
        </label>
      </section>
      {message && <p role="status" className={`mt-4 text-sm ${message.ok ? "text-back" : "text-[var(--danger)]"}`}>{message.text}{message.ok && !rows && <> <Link href="/transactions" className="font-medium text-ink underline underline-offset-2">See transactions</Link></>}</p>}

      {rows && rows.length > 0 && (
        <section className={`${card} mt-4 !p-0`}>
          <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
            <h2 className="font-semibold">{rows.length} new</h2>
            <button type="button" onClick={add} disabled={pending || !picked.length || missing > 0}
              className="h-10 rounded-full bg-ink px-5 text-sm font-semibold text-canvas disabled:opacity-40">
              {missing ? `${missing} need a category` : `Add ${picked.length}`}
            </button>
          </div>
          <ul className="max-h-[65vh] divide-y divide-line/60 overflow-y-auto text-sm">
            {rows.map((r, i) => (
              <li key={i} className={`grid grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-5 py-2.5 sm:grid-cols-[1.5rem_6.5rem_minmax(0,1fr)_8rem_10rem_6rem] ${r.pick ? "" : "opacity-50"}`}>
                <input type="checkbox" checked={r.pick} onChange={(e) => edit(i, { pick: e.target.checked })} aria-label={`Include ${r.description}`} className="size-4 accent-[var(--ink)]" />
                <span className="tabular-nums text-muted max-sm:hidden">{day(r.date)}</span>
                <span className="truncate font-medium">{r.description}</span>
                <select value={r.type} onChange={(e) => edit(i, { type: e.target.value as Preview["type"] })} aria-label="Type" className="h-8 rounded-lg bg-transparent text-muted max-sm:col-start-2">
                  {(r.cents > 0 ? (["expense"] as const) : (["reimbursement", "income"] as const)).map((t) => <option key={t} value={t}>{TYPES[t]}</option>)}
                </select>
                <select value={r.categoryId ?? ""} onChange={(e) => edit(i, { categoryId: e.target.value || null })} aria-label="Category"
                  className={`h-8 rounded-lg bg-transparent ${r.type === "expense" && !r.categoryId && r.pick ? "text-[var(--danger)]" : ""}`}>
                  <option value="">{r.type === "expense" ? "Pick category" : "No category"}</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <span className={`amount text-right tabular-nums max-sm:col-start-3 max-sm:row-start-1 ${r.cents < 0 ? "text-back" : ""}`}>{r.cents < 0 ? "+" : ""}{formatCents(Math.abs(r.cents))}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
