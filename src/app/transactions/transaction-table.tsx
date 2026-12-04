"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import type { TableRow } from "@/db/queries";
import { signedAmount } from "@/lib/money";
import { toFields } from "@/lib/txn-input";
import { bulkEditTransactions, deleteTransactions, updateTransaction, type ActionState } from "./actions";
import { EntryForm } from "./entry-form";
import { Modal } from "./modal";

type Opt = { id: string; name: string };
type Kind = "text" | "date" | "amount" | Opt[]; // an Opt[] means "dropdown with these choices"

const cellInput = "w-full rounded border border-zinc-400 bg-transparent px-1 py-0.5";

/** Click a cell to edit it in place. Enter/blur saves, Escape cancels. Every save goes through the
 *  same validation and ownership checks as the entry form. */
// Everything the entry form needs (for the ⋯ pop-up), plus the rows.
type Props = { rows: TableRow[] } & Omit<React.ComponentProps<typeof EntryForm>, "editing" | "onDone">;

const UNDO_MS = 5000;

export function TransactionTable({ rows: allRows, ...formProps }: Props) {
  const { accounts, categories, subcategories } = formProps;
  const [open, setOpen] = useState<TableRow | null>(null); // the row in the ⋯ pop-up
  const [editing, setEditing] = useState<{ id: string; field: string } | null>(null);
  const [status, setStatus] = useState<ActionState>(null);
  const [pending, startTransition] = useTransition();
  const [selected, setSelected] = useState<Set<string>>(new Set());

  // Delete = hide now, really delete after UNDO_MS. Undo just cancels the timer, so nothing
  // (like a reimbursement's link) is ever lost and rebuilt (Colby, Dec 4).
  const [trash, setTrash] = useState<string[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const waiting = useRef<string[]>([]); // ids whose timer hasn't fired yet
  const rows = allRows.filter((r) => !trash.includes(r.id));

  function flush(ids: string[]) {
    waiting.current = [];
    startTransition(async () => {
      const result = await deleteTransactions(ids);
      setStatus(result);
      setTrash((t) => t.filter((id) => !ids.includes(id))); // on failure the rows come back
    });
  }
  function remove(id: string) {
    const ids = [...trash, id]; // deleting again within the window restarts it for the whole batch
    setTrash(ids);
    setSelected((old) => new Set([...old].filter((x) => x !== id)));
    waiting.current = ids;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => flush(ids), UNDO_MS);
  }
  function undo() {
    clearTimeout(timer.current);
    waiting.current = [];
    setTrash([]);
  }
  // Leaving the table (a filter change remounts it) ends the window early: finish the delete.
  useEffect(() => () => {
    clearTimeout(timer.current);
    if (waiting.current.length) void deleteTransactions(waiting.current);
  }, []);

  const allSelected = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const toggle = (id: string) =>
    setSelected((old) => {
      const next = new Set(old);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(rows.map((r) => r.id)));

  /** Bulk edit the ticked rows; all or nothing on the server. Clears the selection only on success. */
  function applyBulk(patch: { accountId?: string; categoryId?: string; subcategoryId?: string }) {
    startTransition(async () => {
      const result = await bulkEditTransactions([...selected], patch);
      setStatus(result);
      if (result?.ok) setSelected(new Set());
    });
  }

  function save(row: TableRow, field: string, value: string) {
    setEditing(null);
    const fields = toFields(row);
    if ((fields[field] ?? "") === value.trim()) return; // nothing changed
    fields[field] = value;
    if (field === "categoryId") delete fields.subcategoryId; // no Boba under Transport
    const data = new FormData();
    for (const [k, v] of Object.entries(fields)) if (v) data.set(k, v);
    startTransition(async () => setStatus(await updateTransaction(row.id, null, data)));
  }

  /** One table cell: shows `display`, or an editor while it's the cell being edited. */
  function cell(row: TableRow, field: string, display: React.ReactNode, kind: Kind | null, className = "") {
    const isEditing = editing?.id === row.id && editing.field === field;
    if (!kind) return <td className={`px-2 py-1.5 ${className}`}>{display}</td>; // not editable here (use ⋯)
    if (!isEditing)
      return (
        <td className={`cursor-text px-2 py-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-900 ${className}`}
          onClick={() => setEditing({ id: row.id, field })}>
          {display}
        </td>
      );
    const current = toFields(row)[field] ?? "";
    const done = (v: string) => save(row, field, v);
    return (
      <td className={`px-2 py-1 ${className}`}>
        {Array.isArray(kind) ? (
          <select autoFocus defaultValue={current} className={cellInput}
            onChange={(e) => done(e.target.value)} onBlur={() => setEditing(null)}>
            {kind.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        ) : (
          <input autoFocus defaultValue={current} type={kind === "date" ? "date" : "text"}
            inputMode={kind === "amount" ? "decimal" : undefined} className={cellInput}
            onBlur={(e) => done(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
              if (e.key === "Escape") setEditing(null);
            }} />
        )}
      </td>
    );
  }

  if (rows.length === 0) return <p className="text-zinc-500">No transactions yet.</p>;
  return (
    <div>
      {selected.size > 0 && (
        <BulkBar count={selected.size} accounts={accounts} categories={categories} subcategories={subcategories}
          onApply={applyBulk} onCancel={() => setSelected(new Set())} />
      )}
      {trash.length > 0 && (
        <div className="mb-2 flex items-center gap-3 rounded bg-zinc-900 px-3 py-2 text-sm text-white dark:bg-white dark:text-black">
          Deleted {trash.length} transaction(s).
          <button type="button" onClick={undo} className="font-semibold underline">Undo</button>
        </div>
      )}
      <p role="status" className={`mb-2 h-5 text-sm ${status?.ok ? "text-emerald-600" : "text-red-600"}`}>
        {pending ? "Saving…" : status?.message}
      </p>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-zinc-500">
            <tr><th className="w-8 px-2"><input type="checkbox" aria-label="Select all" checked={allSelected} onChange={toggleAll} /></th>
              <th className="px-2">Date</th><th className="px-2">Description</th><th className="px-2">Account</th>
              <th className="px-2">Category</th><th className="px-2 text-right">Amount</th><th className="w-16" /></tr>
          </thead>
          <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {rows.map((r) => {
              const transfer = r.type === "transfer";
              return (
                <tr key={r.id} className={selected.has(r.id) ? "bg-zinc-50 dark:bg-zinc-900" : ""}>
                  <td className="px-2"><input type="checkbox" aria-label="Select row" checked={selected.has(r.id)} onChange={() => toggle(r.id)} /></td>
                  {cell(r, "date", r.date, "date", "whitespace-nowrap tabular-nums text-zinc-500")}
                  {cell(r, "description", r.description || <span className="text-zinc-400">{r.type}</span>, "text")}
                  {cell(r, "accountId", transfer ? `${r.account} → ${r.toAccount}` : r.account, accounts)}
                  {cell(r, "categoryId", r.category ?? "—", transfer ? null : categories)}
                  {cell(r, "amount", signedAmount(r.type, r.amountCents), "amount",
                    `text-right tabular-nums ${r.type === "expense" ? "" : transfer ? "text-zinc-500" : "text-emerald-600"}`)}
                  <td className="whitespace-nowrap px-1">
                    <button type="button" aria-label="Edit all fields" onClick={() => setOpen(r)}
                      className="rounded px-2 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-900">⋯</button>
                    <button type="button" aria-label="Delete" onClick={() => remove(r.id)}
                      className="rounded px-2 text-zinc-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950">✕</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {open && (
        <Modal onClose={() => setOpen(null)}>
          <EntryForm {...formProps} editing={{ id: open.id, fields: toFields(open) }} onDone={() => setOpen(null)} />
        </Modal>
      )}
    </div>
  );
}

/** Appears when rows are ticked: pick any of account / category (+ subcategory), then Apply. */
function BulkBar({ count, accounts, categories, subcategories, onApply, onCancel }: {
  count: number; accounts: Opt[]; categories: Opt[]; subcategories: (Opt & { categoryId: string })[];
  onApply: (patch: { accountId?: string; categoryId?: string; subcategoryId?: string }) => void; onCancel: () => void;
}) {
  const [patch, setPatch] = useState({ accountId: "", categoryId: "", subcategoryId: "" });
  const set = (k: keyof typeof patch, v: string) =>
    setPatch((p) => ({ ...p, [k]: v, ...(k === "categoryId" && { subcategoryId: "" }) }));
  const subs = subcategories.filter((s) => s.categoryId === patch.categoryId);
  const pick = (k: keyof typeof patch, label: string, opts: Opt[]) => (
    <select value={patch[k]} onChange={(e) => set(k, e.target.value)} className={cellInput + " w-auto"}>
      <option value="">{label}</option>
      {opts.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
    </select>
  );
  return (
    <div className="mb-2 flex flex-wrap items-center gap-2 rounded border border-zinc-300 p-2 text-sm dark:border-zinc-700">
      <span className="font-medium">{count} selected:</span>
      {pick("accountId", "Account…", accounts)}
      {pick("categoryId", "Category…", categories)}
      {subs.length > 0 && pick("subcategoryId", "Subcategory…", subs)}
      <button onClick={() => onApply(patch)} className="rounded bg-zinc-900 px-3 py-1 text-white dark:bg-white dark:text-black">Apply</button>
      <button onClick={onCancel} className="px-2 text-zinc-500">Cancel</button>
    </div>
  );
}
