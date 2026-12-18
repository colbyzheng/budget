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
const dayTitle = (d: string) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
/** What a row adds to the month's spending: expenses add, reimbursements take off, the rest don't count. */
const spent = (r: TableRow) => (r.type === "expense" ? r.amountCents : r.type === "reimbursement" ? -r.amountCents : 0);

/** Days with pinned headers (Dec 18). Click a field to edit it in place (Enter/blur saves, Escape cancels), or
 *  open the row for every field. Every save goes through the same checks as the entry form. */
// Everything the entry form needs (for the open row), plus the rows.
type Props = { rows: TableRow[] } & Omit<React.ComponentProps<typeof EntryForm>, "editing" | "onDone">;

export function TransactionTable({ rows, ...formProps }: Props) {
  const { accounts, categories, subcategories } = formProps;
  const [open, setOpen] = useState<TableRow | null>(null); // the row open in the side panel (or sheet)
  const [sheet, setSheet] = useState(false); // phone: the open row shows as a sheet instead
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

  /** One editable field in a row: shows `display`, or an editor while it's the one being edited. */
  function cell(row: TableRow, field: string, display: React.ReactNode, kind: Kind | null, className = "") {
    const isEditing = editing?.id === row.id && editing.field === field;
    if (!kind) return <span className={`min-w-0 truncate ${className}`}>{display}</span>; // not editable here (open the row)
    if (!isEditing)
      return (
        <span className={`min-w-0 ${className}`}>
          {/* A real button, so Tab + Enter edits it too. */}
          <button type="button" onClick={() => setEditing({ id: row.id, field })}
            className="-mx-1.5 max-w-full cursor-text truncate rounded-md px-1.5 py-1 text-left text-[inherit] hover:bg-line/60">{display}</button>
        </span>
      );
    const current = toFields(row)[field] ?? "";
    const done = (v: string) => save(row, field, v);
    return (
      <span className={`min-w-0 ${className}`}>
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
      </span>
    );
  }

  // Desktop opens the row beside the list (Mercury); a phone opens it as a sheet.
  const openRow = (r: TableRow) => { setOpen(r); setSheet(!matchMedia("(min-width: 1280px)").matches); };

  if (rows.length === 0)
    return <p className="rounded-2xl border border-line bg-surface p-10 text-center text-muted">No transactions here.</p>;
  const days = Map.groupBy(rows, (r) => r.date);
  const cols = "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 sm:grid-cols-[1.5rem_minmax(0,1fr)_9rem_9rem_7rem_4.5rem]";
  return (
    <div className={`grid items-start gap-6 ${open && !sheet ? "xl:grid-cols-[minmax(0,1fr)_28rem]" : ""}`}>
      <div className="min-w-0">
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
        <div className="swap-in rounded-2xl border border-line bg-surface text-sm">
          <div className={`${cols} border-b border-line px-4 py-2.5 text-xs text-muted max-sm:hidden`}>
            {check(rows.map((r) => r.id), "Select all")}<span>Description</span><span>Account</span><span>Category</span>
            <span className="text-right">Amount</span><span />
          </div>
          {[...days].map(([date, list]) => {
            const net = list.reduce((t, r) => t + spent(r), 0);
            return (
              <section key={date} aria-label={dayTitle(date)}>
                {/* Pinned while its day scrolls by (Monzo / Revolut), with what that day cost. */}
                <h3 className={`${cols} sticky top-0 z-[1] border-b border-line/60 bg-surface/90 px-4 py-2 text-xs font-semibold backdrop-blur first:rounded-t-2xl`}>
                  <span className="max-sm:hidden">{check(list.map((r) => r.id), `Select ${dayTitle(date)}`)}</span>
                  <span>{dayTitle(date)}</span>
                  <span className="amount text-right font-medium tabular-nums text-muted sm:col-start-5">{net ? formatCents(net) : ""}</span>
                </h3>
                {list.map((r) => {
                  const transfer = r.type === "transfer";
                  const on = open?.id === r.id;
                  return (
                    <div key={r.id} className={`group ${cols} border-b border-line/40 px-4 py-1.5 last:border-b-0 ${on ? "bg-line/50" : selected.has(r.id) ? "bg-canvas" : "hover:bg-canvas/50"}`}>
                      <span className="max-sm:hidden">{check([r.id], "Select row")}</span>
                      {/* Phone: one tap opens the row; the account and category sit under the name. */}
                      <button type="button" onClick={() => openRow(r)} className="min-w-0 py-1.5 text-left sm:hidden">
                        <span className="block truncate font-medium">{r.description || r.type}</span>
                        <span className="block truncate text-xs text-muted">{[r.category, transfer ? `${r.account} → ${r.toAccount}` : r.account].filter(Boolean).join(" · ")}</span>
                      </button>
                      {cell(r, "description", r.description || <span className="text-muted">{r.type}</span>, "text", "font-medium max-sm:hidden")}
                      {cell(r, "accountId", transfer ? `${r.account} → ${r.toAccount}` : r.account, accounts, "text-muted max-sm:hidden")}
                      {cell(r, "categoryId", r.category
                        ? <span className="inline-flex items-center gap-2"><span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: categoryColor(r.category) }} />{r.category}</span>
                        : <span className="text-muted">—</span>, transfer ? null : categories, "max-sm:hidden")}
                      <span className={`amount whitespace-nowrap text-right font-medium tabular-nums ${r.type === "expense" ? "" : transfer ? "text-muted" : "text-back"}`}>
                        <span className="sm:hidden">{signedAmount(r.type, r.amountCents).replace("−", "")}</span>
                        <span className="max-sm:hidden">{cell(r, "amount", signedAmount(r.type, r.amountCents).replace("−", ""), "amount")}</span>
                      </span>
                      {/* Row actions show on hover with a mouse. */}
                      <span className="whitespace-nowrap text-right max-sm:hidden [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:focus-within:opacity-100">
                        <button type="button" aria-label="Open" onClick={() => openRow(r)}
                          className="tap inline-flex size-8 items-center justify-center rounded-full text-muted hover:bg-line/60 hover:text-ink">
                          <Icon size={16} d="M5 10h.01M10 10h.01M15 10h.01" />
                        </button>
                        <button type="button" aria-label="Delete" onClick={() => remove(r)}
                          className="tap inline-flex size-8 items-center justify-center rounded-full text-muted hover:bg-[var(--danger)]/10 hover:text-[var(--danger)]">
                          <Icon size={14} d="M5 5l10 10M15 5L5 15" />
                        </button>
                      </span>
                    </div>
                  );
                })}
              </section>
            );
          })}
        </div>
      </div>
      {open && !sheet && (
        <aside className="sticky top-4 max-xl:hidden">
          <div className="max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl border border-line bg-surface p-5 [scrollbar-width:thin]">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-semibold">{shortDate(open.date)}</h2>
              <button type="button" aria-label="Close" onClick={() => setOpen(null)}
                className="-mr-2 flex size-9 items-center justify-center rounded-full text-muted hover:bg-line/60 hover:text-ink">
                <Icon d="M5 5l10 10M15 5L5 15" size={16} />
              </button>
            </div>
            {/* key: another row cross-fades in with its own fields. */}
            <div key={open.id} className="swap-in">
              <EntryForm {...formProps} editing={{ id: open.id, fields: toFields(open) }} onDone={() => setOpen(null)} />
            </div>
          </div>
        </aside>
      )}
      {open && sheet && (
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
