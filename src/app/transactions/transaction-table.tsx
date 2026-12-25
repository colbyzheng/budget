"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import type { DeletedTxn, TableRow } from "@/db/queries";
import { categoryColor } from "@/lib/category-color";
import { formatCents, signedAmount } from "@/lib/money";
import { isSavingKind, toFields } from "@/lib/txn-input";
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
const weekday = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
/** The day header's quiet half: "Today", "Yesterday", else the weekday. */
const dayWord = (d: string, today: string) => {
  const ago = (Date.parse(today) - Date.parse(d)) / 864e5;
  return ago === 0 ? "Today" : ago === 1 ? "Yesterday" : weekday(d);
};
/** What a row adds to the month's spending: expenses add, reimbursements take off, the rest don't count. */
const spent = (r: TableRow) => (r.type === "expense" ? r.amountCents : r.type === "reimbursement" ? -r.amountCents : 0);

/** Days with pinned headers (Dec 18). Click a field to edit it in place (Enter/blur saves, Escape cancels), or
 *  open the row for every field. Every save goes through the same checks as the entry form. */
// Everything the entry form needs (for the open row), plus the rows.
// `openId` (?open= in the address, e.g. from ⌘K): open that row when the table loads.
type Props = { rows: TableRow[]; openId?: string } & Omit<React.ComponentProps<typeof EntryForm>, "editing" | "onDone" | "onDelete">;

/** Auto-added and not categorized yet (M12): the same ink pill as an event's "Now". Picking a category clears it. */
const reviewPill = <span className="shrink-0 rounded-full bg-ink px-1.5 py-0.5 text-[10px] font-semibold text-canvas">Review</span>;
/** A quiet bolt on rows the iPhone added by itself. */
const autoMark = (
  <span title="Auto-added" className="inline-flex shrink-0 text-muted/70">
    <Icon size={12} d="M11 2 4 11h5l-1 7 7-9h-5l1-7z" /><span className="sr-only">auto</span>
  </span>
);

const PANEL_MS = 300; // the side panel's slide, same as the list's width change
/** The edit form's starting point for a row, including what it pays back (kept as a choice in "Pays back"). */
const editingOf = (r: TableRow) => ({
  id: r.id, fields: toFields(r), needsReview: r.needsReview === true,
  parent: r.reimbursesId && r.parentDate ? { id: r.reimbursesId, date: r.parentDate, description: r.parentDescription ?? "" } : undefined,
});

export function TransactionTable({ rows, openId, ...formProps }: Props) {
  const { accounts, categories, subcategories, today } = formProps;
  const [open, setOpen] = useState<TableRow | null>(null); // the row open in the side panel (or sheet)
  const [sheet, setSheet] = useState(false); // phone: the open row shows as a sheet instead
  // In = shown. The panel (and the sheet) stay mounted while `in` is false, so they can animate out first.
  const [panelIn, setPanelIn] = useState(false);
  const [sheetIn, setSheetIn] = useState(false);
  const [leaving, setLeaving] = useState<Set<string>>(new Set()); // deleted rows, collapsing
  const [cooldown, setCooldown] = useState(false); // row ✕s ignore clicks for a moment after a delete
  const [editing, setEditing] = useState<{ id: string; field: string } | null>(null);
  const [status, setStatus] = useState<ActionState>(null);
  const [pending, startTransition] = useTransition();
  const [selected, setSelected] = useState<Set<string>>(new Set());

  // Delete right away; keep what was deleted so Undo can put it back, links included (Colby, Dec 4).
  const [undo, setUndo] = useState<{ d: DeletedTxn; label: string } | null>(null);

  const unleave = (id: string) => setLeaving((old) => { const next = new Set(old); next.delete(id); return next; });
  /** The row collapses (real height, not a jump), and the ✕s rest for a moment so the next row's ✕,
   *  which slides up under the cursor, can't be hit by a double-click (customer test, Dec 18). */
  function remove(row: TableRow) {
    setSelected((old) => new Set([...old].filter((x) => x !== row.id)));
    setLeaving((old) => new Set(old).add(row.id));
    setCooldown(true);
    setTimeout(() => setCooldown(false), 700);
    startTransition(async () => {
      const result = await deleteTransaction(row.id);
      setStatus(result.ok ? null : result); // success shows the Undo bar instead
      if (result.undo) setUndo({ d: result.undo, label: row.description || row.type });
      else unleave(row.id);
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
    unleave(d.row.id);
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
      <span data-cell-edit className={`min-w-0 ${className}`}>
        {Array.isArray(kind) ? (
          <select autoFocus defaultValue={current} className={cellInput}
            onChange={(e) => done(e.target.value)} onBlur={() => setEditing(null)}>
            {/* Nothing picked yet (a Review row): start on a blank line, so choosing the first option still counts as a change. */}
            {!current && <option value="" disabled hidden>Choose…</option>}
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
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const openRow = (r: TableRow) => {
    clearTimeout(closeTimer.current);
    const phone = !matchMedia("(min-width: 1280px)").matches;
    setOpen(r);
    setSheet(phone);
    if (phone) setSheetIn(true);
    else requestAnimationFrame(() => setPanelIn(true)); // a frame at width 0 first, so the slide has a start
  };
  /** Slide the panel out, then drop it. The sheet animates itself and calls back (Modal onClose). */
  const close = () => {
    if (sheet) return setSheetIn(false);
    setPanelIn(false);
    closeTimer.current = setTimeout(() => setOpen(null), PANEL_MS);
  };
  const closeRef = useRef(close);
  useEffect(() => { closeRef.current = close; });
  const deleteOpen = () => { if (open) { close(); remove(open); } };

  // Escape closes the side panel (the sheet is a dialog and does its own), unless a cell edit or a pop-up has it.
  const panelShown = !!open && !sheet;
  useEffect(() => {
    if (!panelShown) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || document.querySelector("dialog[open], :popover-open")) return;
      if ((e.target as HTMLElement).closest?.("[data-cell-edit]")) return;
      closeRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [panelShown]);

  // ?open=<id>: open that row, bring it into view, and tidy the address (so a refresh doesn't reopen it).
  useEffect(() => {
    const r = openId && rows.find((x) => x.id === openId);
    if (!r) return;
    openRow(r); // eslint-disable-line react-hooks/set-state-in-effect -- reading the URL once on load
    requestAnimationFrame(() => document.getElementById(`row-${r.id}`)?.scrollIntoView({ block: "center", behavior: "smooth" }));
    const url = new URL(window.location.href);
    url.searchParams.delete("open");
    window.history.replaceState(null, "", url);
  }, [openId]); // eslint-disable-line react-hooks/exhaustive-deps -- per new ?open= (⌘K from this same month doesn't remount)

  // Bulk bar and Undo float over the page; kept when the list is empty, so deleting the last row still offers Undo.
  const floating = (
        <div className={dock}>
        {selected.size > 0 && (
          <BulkBar count={selected.size} accounts={rows.some((r) => r.type === "expense" && selected.has(r.id)) ? accounts.filter((a) => !isSavingKind(a.kind)) : accounts} categories={categories} subcategories={subcategories}
            onApply={applyBulk} onCancel={() => setSelected(new Set())} />
        )}
        {undo && (
          <div role="status" className={`${floatingBar} gap-3 bg-ink text-canvas`}>
            Deleted &ldquo;{undo.label}&rdquo;
            <button type="button" onClick={() => restore(undo.d)} className="rounded-full px-2 py-1 font-semibold hover:bg-canvas/15">Undo</button>
          </div>
        )}
        </div>
  );
  if (rows.length === 0)
    return <>{floating}<p className="swap-in rounded-2xl border border-line bg-surface p-10 text-center text-muted">No transactions here.</p></>;
  const days = Map.groupBy(rows, (r) => r.date);
  const cols = "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 sm:grid-cols-[1.5rem_minmax(0,1fr)_9rem_9rem_7rem_4.5rem]";
  return (
    // The panel's column grows from 0 while the panel slides in from the right, so the list narrows smoothly.
    <div className="grid items-start xl:grid-cols-[minmax(0,1fr)_var(--panel-w)] xl:transition-[grid-template-columns] xl:duration-300 xl:ease-[var(--ease-sheet)]"
      style={{ "--panel-w": panelIn && !sheet ? "29.5rem" : "0rem" } as React.CSSProperties}>
      <div className="min-w-0">
        {floating}
        <p role="status" className={`mb-2 h-5 text-sm ${status?.ok ? "text-back" : "text-[var(--danger)]"}`}>
          {pending ? "Saving…" : status?.message}
        </p>
        {/* One card per day with room between them, so a day reads as a group, not as another row (Colby, Dec 18). */}
        <div className="swap-in space-y-3 text-sm">
          <div className={`${cols} rounded-xl bg-surface/85 px-4 py-2 text-xs text-muted backdrop-blur max-sm:hidden`}>
            {check(rows.map((r) => r.id), "Select all")}<span>Description</span><span>Account</span><span>Category</span>
            <span className="text-right">Amount</span><span />
          </div>
          {[...days].map(([date, list]) => {
            const net = list.reduce((t, r) => t + spent(r), 0);
            return (
              // overflow-clip (not hidden) rounds the card without breaking the pinned header.
              <section key={date} aria-label={dayTitle(date)} className="overflow-clip rounded-2xl border border-line bg-surface">
                {/* A tinted band pinned while its day scrolls by (Monzo / Revolut): the date big, the weekday quiet,
                    what the day cost on the right. Opaque, so rows never show through it. */}
                <h3 className={`${cols} day-band sticky top-0 z-[1] px-4 py-2.5`}>
                  <span className="max-sm:hidden">{check(list.map((r) => r.id), `Select ${dayTitle(date)}`)}</span>
                  <span className="flex min-w-0 items-baseline gap-2">
                    <span className="text-[15px] font-semibold tracking-tight">{shortDate(date)}</span>
                    <span className="truncate text-xs font-normal text-muted">{dayWord(date, today)}</span>
                  </span>
                  <span className={`amount text-right text-[13px] font-normal tabular-nums sm:col-start-5 ${net < 0 ? "text-back" : "text-muted"}`}>
                    {net ? (net < 0 ? `+${formatCents(-net)}` : formatCents(net)) : ""}
                  </span>
                </h3>
                {list.map((r) => {
                  const transfer = r.type === "transfer";
                  const on = open?.id === r.id;
                  return (
                    <div key={r.id} id={`row-${r.id}`} className={`group ${cols} border-b border-line/40 px-4 py-1.5 last:border-b-0 ${leaving.has(r.id) ? "row-out" : ""} ${on ? "bg-line/50" : selected.has(r.id) ? "bg-canvas" : "hover:bg-canvas/50"}`}>
                      <span className="max-sm:hidden">{check([r.id], "Select row")}</span>
                      {/* Phone: one tap opens the row; the account and category sit under the name. */}
                      <button type="button" onClick={() => openRow(r)} className="min-w-0 py-1.5 text-left sm:hidden">
                        <span className="flex items-center gap-1.5"><span className="min-w-0 truncate font-medium">{r.description || r.type}</span>{r.source === "sync" && autoMark}</span>
                        <span className="flex items-center gap-1.5 text-xs text-muted">{r.needsReview && reviewPill}<span className="min-w-0 truncate">{[r.category, transfer ? `${r.account} → ${r.toAccount}` : r.account].filter(Boolean).join(" · ")}</span></span>
                      </button>
                      {/* The bolt rides inside the cell's button: a wrapper around the cell would shrink it and clip every name. */}
                      {cell(r, "description", r.source === "sync"
                        ? <span className="flex items-center gap-1.5"><span className="min-w-0 truncate">{r.description || <span className="text-muted">{r.type}</span>}</span>{autoMark}</span>
                        : r.description || <span className="text-muted">{r.type}</span>, "text", "font-medium max-sm:hidden")}
                      {cell(r, "accountId", transfer ? `${r.account} → ${r.toAccount}` : r.account, accounts, "text-muted max-sm:hidden")}
                      {cell(r, "categoryId", r.needsReview ? reviewPill : r.category
                        ? <span className="inline-flex items-center gap-2"><span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: categoryColor(r.category) }} />{r.category}</span>
                        : <span className="text-muted">—</span>, transfer ? null : categories, "max-sm:hidden")}
                      <span className={`amount whitespace-nowrap text-right font-medium tabular-nums ${r.type === "expense" ? "" : transfer ? "text-muted" : "text-back"}`}>
                        <span className="sm:hidden">{signedAmount(r.type, r.amountCents).replace("−", "")}</span>
                        <span className="max-sm:hidden">{cell(r, "amount", signedAmount(r.type, r.amountCents).replace("−", ""), "amount")}</span>
                      </span>
                      {/* Row actions show on hover with a mouse. */}
                      <span className={`whitespace-nowrap text-right max-sm:hidden ${cooldown ? "pointer-events-none" : ""} [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:focus-within:opacity-100`}>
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
        <aside className="sticky top-4 overflow-x-clip max-xl:hidden">
          <div className={`w-[29.5rem] pl-6 transition-[translate,opacity] duration-300 ease-[var(--ease-sheet)] ${panelIn ? "" : "translate-x-full opacity-0"}`}>
          <div className="max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl border border-line bg-surface p-5 [scrollbar-width:thin]">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="min-w-0 truncate text-lg font-semibold">{open.description || shortDate(open.date)}</h2>
              <button type="button" aria-label="Close" onClick={close}
                className="-mr-2 flex size-9 items-center justify-center rounded-full text-muted hover:bg-line/60 hover:text-ink">
                <Icon d="M5 5l10 10M15 5L5 15" size={16} />
              </button>
            </div>
            {/* key: another row cross-fades in with its own fields. */}
            <div key={open.id} className="swap-in">
              <EntryForm {...formProps} editing={editingOf(open)} onDone={close} onDelete={deleteOpen} />
            </div>
          </div>
          </div>
        </aside>
      )}
      {open && sheet && (
        <Modal open={sheetIn} onClose={() => { setSheetIn(false); setOpen(null); }}>
          <h2 className="mb-3 truncate text-lg font-semibold">{open.description || shortDate(open.date)}</h2>
          <EntryForm {...formProps} editing={editingOf(open)} onDone={close} onDelete={deleteOpen} />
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
