"use client";
import { useEffect, useState, useTransition } from "react";
import type { DeletedTxn, TableRow } from "@/db/queries";
import { categoryColor } from "@/lib/category-color";
import { formatCents, signedAmount } from "@/lib/money";
import { toFields } from "@/lib/txn-input";
import { bulkEditTransactions, deleteTransaction, undoDelete, updateTransaction, type ActionState } from "./actions";
import { EntryForm } from "./entry-form";
import { Modal } from "../modal";
import { Icon } from "../ui-icon";
import { box, dock, floatingBar } from "./ui";

type Opt = { id: string; name: string };
type Kind = "text" | "date" | "amount" | Opt[]; // an Opt[] means "dropdown with these choices"

const cellInput = "w-full rounded-md bg-surface px-2 py-1 shadow-[inset_0_0_0_1.5px_var(--ink)] outline-none";
const shortDate = (d: string) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const monthTitle = (m: string) =>
  new Date(`${m}-15T12:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
/** What a row adds to the month's spending: expenses add, reimbursements take off, the rest don't count. */
const spent = (r: TableRow) => (r.type === "expense" ? r.amountCents : r.type === "reimbursement" ? -r.amountCents : 0);

/** Click a cell to edit it in place. Enter/blur saves, Escape cancels. Every save goes through the
 *  same validation and ownership checks as the entry form. */
// Everything the entry form needs (for the ⋯ pop-up), plus the rows.
type Props = { rows: TableRow[] } & Omit<React.ComponentProps<typeof EntryForm>, "editing" | "onDone">;

export function TransactionTable({ rows, ...formProps }: Props) {
  const { accounts, categories, subcategories } = formProps;
  const [open, setOpen] = useState<TableRow | null>(null); // the row in the ⋯ pop-up
  const [editing, setEditing] = useState<{ id: string; field: string } | null>(null);
  const [status, setStatus] = useState<ActionState>(null);
  const [pending, startTransition] = useTransition();
  const [selected, setSelected] = useState<Set<string>>(new Set());

  // Delete right away; keep what was deleted so Undo can put it back, links included (Colby, Dec 4).
  const [undo, setUndo] = useState<{ d: DeletedTxn; label: string } | null>(null);

  function remove(row: TableRow) {
    setSelected((old) => new Set([...old].filter((x) => x !== row.id)));
    startTransition(async () => {
      const result = await deleteTransaction(row.id);
      setStatus(result.ok ? null : result); // success shows the Undo bar instead
      if (result.undo) setUndo({ d: result.undo, label: row.description || row.type });
    });
  }
  // The Undo bar goes away by itself after 8 seconds.
  useEffect(() => {
    if (!undo) return;
    const t = setTimeout(() => setUndo(null), 8000);
    return () => clearTimeout(t);
  }, [undo]);
  function restore(d: DeletedTxn) {
    setUndo(null);
    startTransition(async () => setStatus(await undoDelete(d)));
  }

  /** Tick or untick a group: the whole table, a month, or one row. A part-ticked group ticks all of it. */
  const toggle = (ids: string[]) =>
    setSelected((old) => {
      const all = ids.every((id) => old.has(id));
      const next = new Set(old);
      for (const id of ids) if (all) next.delete(id); else next.add(id);
      return next;
    });
  const check = (ids: string[], label: string) => {
    const n = ids.filter((id) => selected.has(id)).length;
    return (
      <input type="checkbox" aria-label={label} checked={n > 0 && n === ids.length} onChange={() => toggle(ids)}
        ref={(el) => { if (el) el.indeterminate = n > 0 && n < ids.length; }} // the "–" box: some of the month is ticked
        className="size-4 align-middle accent-[var(--ink)] pointer-coarse:size-6" />
    );
  };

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
    if (!kind) return <td className={`px-2 py-3 ${className}`}>{display}</td>; // not editable here (use ⋯)
    if (!isEditing)
      return (
        <td className={`px-2 py-3 ${className}`}>
          {/* A real button, so Tab + Enter edits a cell too. */}
          <button type="button" onClick={() => setEditing({ id: row.id, field })}
            className="-mx-1.5 cursor-text rounded-md px-1.5 py-1 text-[inherit] hover:bg-line/60">{display}</button>
        </td>
      );
    const current = toFields(row)[field] ?? "";
    const done = (v: string) => save(row, field, v);
    return (
      <td className={`px-2 py-1.5 ${className}`}>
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

  if (rows.length === 0)
    return <p className="rounded-2xl border border-line bg-surface p-10 text-center text-muted">No transactions match. Press + to add one, or clear the filters.</p>;
  // Mercury-style: one quiet card, months as headings with what was spent, no grid lines.
  const months = Map.groupBy(rows, (r) => r.date.slice(0, 7));
  return (
    <div>
      <div className={dock}>
      {selected.size > 0 && (
        <BulkBar count={selected.size} accounts={accounts} categories={categories} subcategories={subcategories}
          onApply={applyBulk} onCancel={() => setSelected(new Set())} />
      )}
      {undo && (
        <div role="status" className={`${floatingBar} gap-3 bg-ink text-canvas`}>
          Deleted &ldquo;{undo.label}&rdquo;
          <button type="button" onClick={() => restore(undo.d)} className="rounded-full px-2 py-1 font-semibold hover:bg-canvas/15">Undo</button>
        </div>
      )}
      </div>
      <p role="status" className={`mb-2 h-5 text-sm ${status?.ok ? "text-back" : "text-[var(--danger)]"}`}>
        {pending ? "Saving…" : status?.message}
      </p>
      <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-muted">
            <tr><th className="w-10 py-3 pl-4 pr-2">{check(rows.map((r) => r.id), "Select all")}</th>
              <th className="px-2 font-medium">Date</th><th className="px-2 font-medium">Description</th><th className="px-2 font-medium">Account</th>
              <th className="px-2 font-medium">Category</th><th className="px-2 text-right font-medium">Amount</th><th className="w-20" /></tr>
          </thead>
          {[...months].map(([month, list]) => (
            <tbody key={month}>
              <tr className="border-t border-line bg-canvas/60">
                <td className="py-2.5 pl-4 pr-2">{check(list.map((r) => r.id), `Select ${monthTitle(month)}`)}</td>
                <th colSpan={4} className="px-2 py-2.5 text-left font-semibold">{monthTitle(month)}</th>
                <td className="amount px-2 py-2.5 text-right text-xs text-muted tabular-nums">Spent {formatCents(list.reduce((t, r) => t + spent(r), 0))}</td>
                <td />
              </tr>
              {list.map((r) => {
                const transfer = r.type === "transfer";
                return (
                  <tr key={r.id} className={`reveal group border-t border-line/60 ${selected.has(r.id) ? "bg-canvas" : "hover:bg-canvas/50"}`}>
                    <td className="py-3 pl-4 pr-2">{check([r.id], "Select row")}</td>
                    {cell(r, "date", shortDate(r.date), "date", "whitespace-nowrap tabular-nums text-muted")}
                    {cell(r, "description", r.description || <span className="text-muted">{r.type}</span>, "text", "font-medium")}
                    {cell(r, "accountId", transfer ? `${r.account} → ${r.toAccount}` : r.account, accounts, "text-muted")}
                    {cell(r, "categoryId", r.category
                      ? <span className="inline-flex items-center gap-2"><span aria-hidden className="size-2 rounded-full" style={{ background: categoryColor(r.category) }} />{r.category}</span>
                      : <span className="text-muted">—</span>, transfer ? null : categories)}
                    {cell(r, "amount", signedAmount(r.type, r.amountCents), "amount",
                      `amount whitespace-nowrap text-right font-medium tabular-nums ${r.type === "expense" ? "" : transfer ? "text-muted" : "text-back"}`)}
                    {/* Row actions show on hover with a mouse; always visible on touch screens. */}
                    <td className="whitespace-nowrap pr-2 text-right [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:focus-within:opacity-100">
                      <button type="button" aria-label="Edit all fields" onClick={() => setOpen(r)}
                        className="tap inline-flex size-8 items-center justify-center rounded-full text-muted hover:bg-line/60 hover:text-ink">
                        <Icon size={16} d="M5 10h.01M10 10h.01M15 10h.01" />
                      </button>
                      <button type="button" aria-label="Delete" onClick={() => remove(r)}
                        className="tap inline-flex size-8 items-center justify-center rounded-full text-muted hover:bg-[var(--danger)]/10 hover:text-[var(--danger)]">
                        <Icon size={14} d="M5 5l10 10M15 5L5 15" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          ))}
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
    <select value={patch[k]} onChange={(e) => set(k, e.target.value)} className={box}>
      <option value="">{label}</option>
      {opts.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
    </select>
  );
  return (
    <div className={`${floatingBar} border border-line bg-surface`}>
      <span className="font-medium">{count} selected:</span>
      {pick("accountId", "Account…", accounts)}
      {pick("categoryId", "Category…", categories)}
      {subs.length > 0 && pick("subcategoryId", "Subcategory…", subs)}
      <button onClick={() => onApply(patch)} className="h-9 rounded-full bg-ink px-4 font-medium text-canvas">Apply</button>
      <button onClick={onCancel} className="h-9 rounded-full px-3 text-muted hover:bg-line/60 hover:text-ink">Cancel</button>
    </div>
  );
}
