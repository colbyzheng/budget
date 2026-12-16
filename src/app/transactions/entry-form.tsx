"use client";
import { startTransition, useActionState, useId, useRef, useState, type FormEvent } from "react";
import { centsToInput, formatCents, parseCents, splitOwed } from "@/lib/money";
import { rankParents, type OwedExpense } from "@/lib/parents";
import { suggestCategory, type PastEntry } from "@/lib/suggest";
import { INCOME_SOURCES, TXN_TYPES, type TxnType } from "@/lib/txn-input";
import { createTransaction, updateTransaction, type ActionState } from "./actions";

type Opt = { id: string; name: string };
type Trip = Opt & { startDate: string; endDate: string };
/** Trips whose dates include `date`. */
const tripsOn = (trips: Trip[], date: string) => trips.filter((t) => t.startDate <= date && date <= t.endDate);
type Props = {
  accounts: Opt[];
  categories: Opt[];
  subcategories: (Opt & { categoryId: string })[];
  owed: OwedExpense[];
  history: PastEntry[];
  trips: Trip[];
  today: string;
  // Edit mode (the table's ⋯ button): start from a saved row, save over it, then close (Colby, Dec 4).
  editing?: { id: string; fields: Record<string, string> };
  onDone?: () => void;
};

// Cleared after each save (unique per receipt). Everything else stays for the next entry (Colby, Dec 4).
const PER_RECEIPT = ["amount", "description", "split", "people", "owed", "owedBy", "reimbursesId"];

// Stripe-style fields: 44px tall, 16px text (no zoom on iPhone), a hairline ring that turns ink on focus
// and red when the field needs fixing.
const inputCls =
  "h-11 w-full rounded-xl bg-surface px-3 text-base shadow-[inset_0_0_0_1px_var(--line)] outline-none " +
  "hover:shadow-[inset_0_0_0_1px_var(--muted)] focus:shadow-[inset_0_0_0_1.5px_var(--ink)] " +
  "aria-invalid:shadow-[inset_0_0_0_1.5px_var(--danger)] has-[option[value='']:checked]:text-muted";

const TYPE_HINT: Partial<Record<TxnType, string>> = {
  reimbursement: "Money back for something you paid. Link it to the expense to take it off your spending.",
  transfer: "Moving your own money, like paying a card or saving. Never counts as spending.",
};

/** What must be filled in before saving. Each message says how to fix it (no "invalid input"). */
function check(v: Record<string, string>): Record<string, string> {
  const e: Record<string, string> = {};
  if (!v.date) e.date = "Pick a date.";
  if (!parseCents(v.amount ?? "")) e.amount = "Enter an amount, like 12.50.";
  if (!v.accountId) e.accountId = "Choose an account.";
  if (v.type === "transfer" && !v.toAccountId) e.toAccountId = "Choose where the money went.";
  if (v.type === "transfer" && v.toAccountId && v.toAccountId === v.accountId) e.toAccountId = "Pick a different account.";
  if (v.type === "expense" && !v.categoryId) e.categoryId = "Choose a category.";
  return e;
}

export function EntryForm({ accounts, categories, subcategories, owed, history, trips, today, editing, onDone }: Props) {
  const listId = useId(); // the Add panel and ⋯ edit can both be on the page: ids must differ
  const form = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<Record<string, string>>({}); // shown after a Save/Add that didn't pass
  // During a trip, new entries start linked to it (you can clear it).
  const blank = { type: "expense", date: today, tripId: tripsOn(trips, today)[0]?.id ?? "" };
  const [v, setV] = useState<Record<string, string>>(editing?.fields ?? blank);
  // Phone quick-add (Colby, Dec 4): only amount, description, account, category until you tap More.
  const [more, setMore] = useState(!!editing); // editing shows every field
  const extra = more ? "" : "max-sm:hidden";
  const [state, action, pending] = useActionState<ActionState, FormData>(async (prev, data) => {
    const result = editing ? await updateTransaction(editing.id, prev, data) : await createTransaction(prev, data);
    // Only on success, so a failed save keeps what you typed. Edit closes; Add clears the per-receipt fields.
    if (result?.ok && editing) onDone?.();
    else if (result?.ok) setV((old) => ({ ...old, ...Object.fromEntries(PER_RECEIPT.map((k) => [k, ""])) }));
    return result;
  }, null);

  const type = v.type as TxnType;
  const set = (name: string, value: string) => {
    if (errors[name]) setErrors((old) => { const next = { ...old }; delete next[name]; return next; }); // fixing a field clears its message
    setV((old) => {
      const next = { ...old, [name]: value };
      if (name === "categoryId") Object.assign(next, { subcategoryId: "", suggested: "" }); // your pick; no Boba under Transport
      // A new date outside the chosen trip moves it to the trip on that date, if any.
      if (name === "date" && !tripsOn(trips, value).some((t) => t.id === next.tripId)) next.tripId = tripsOn(trips, value)[0]?.id ?? "";
      // Auto-suggest fills the category only while it's empty or still our own guess, never over your pick (Colby, Dec 4).
      if ((name === "description" || name === "type") && (!next.categoryId || next.suggested)) {
        const s = suggestCategory(next.type as TxnType, next.description ?? "", history);
        Object.assign(next, s
          ? { categoryId: s.categoryId, subcategoryId: s.subcategoryId ?? "", suggested: "1" }
          : next.suggested ? { categoryId: "", subcategoryId: "", suggested: "" } : {}); // our guess no longer fits: take it back
      }
      // Changing the amount or head count re-fills "owed"; typing in "owed" directly overrides it.
      if ((name === "amount" || name === "people") && next.split) {
        const owed = splitOwed(parseCents(next.amount ?? "") ?? 0, Number(next.people));
        next.owed = owed ? centsToInput(owed) : "";
      }
      return next;
    });
  };
  const errId = (name: string) => `${listId}-${name}-error`;
  // Props for a controlled input/select: one line per field instead of repeating name/value/onChange.
  const bind = (name: string) => ({
    name,
    value: v[name] ?? "",
    onChange: (e: { target: { value: string } }) => set(name, e.target.value),
    className: inputCls,
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? errId(name) : undefined,
  });
  const err = (name: string) => ({ error: errors[name], errorId: errId(name) });

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); // we decide what clears, not the browser
    const found = check(v);
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      setMore(true); // the field may be one the phone hides until "More options"
      requestAnimationFrame(() => form.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus()); // straight to the first fix
      return;
    }
    const data = new FormData(e.currentTarget);
    startTransition(() => action(data));
  }

  const subs = subcategories.filter((s) => s.categoryId === v.categoryId);
  // When editing a reimbursement, don't count its own saved amount against its parent,
  // or a fully repaid parent would vanish from the list and saving would silently unlink it.
  const ownCents = parseCents(editing?.fields.amount ?? "") ?? 0;
  const owedNow = owed.map((p) =>
    p.id === editing?.fields.reimbursesId ? { ...p, reimbursedCents: p.reimbursedCents - ownCents } : p);
  const parents = rankParents(owedNow, parseCents(v.amount ?? "") ?? 0);

  return (
    // noValidate: our own messages under each field replace the browser's "Please fill out this field" bubble.
    <form ref={form} noValidate onSubmit={onSubmit} className="grid grid-cols-1 gap-x-4 gap-y-3.5 sm:grid-cols-2">
      {/* First, since it decides which fields appear. Equal tabs, the chosen one raised (Stripe's tabs); 2×2 on a phone so "Reimbursement" fits. */}
      <fieldset className="sm:col-span-2">
        <legend className="sr-only">Type</legend>
        {/* One raised thumb slides to the chosen type (iOS segmented control). Gapless grid, so moving by
            its own width (100%) lands exactly on the next cell: column = i % 2 on a phone, i on desktop. */}
        <div className="relative grid grid-cols-2 rounded-xl bg-line/70 p-1 sm:grid-cols-4"
          style={{ "--i": TXN_TYPES.indexOf(type), "--col": TXN_TYPES.indexOf(type) % 2, "--row": Math.floor(TXN_TYPES.indexOf(type) / 2) } as React.CSSProperties}>
          <span aria-hidden className="absolute left-1 top-1 h-[calc(50%-4px)] w-[calc(50%-4px)] translate-x-[calc(var(--col)*100%)] translate-y-[calc(var(--row)*100%)] rounded-lg bg-surface shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] sm:h-[calc(100%-8px)] sm:w-[calc(25%-2px)] sm:translate-x-[calc(var(--i)*100%)] sm:translate-y-0" />
          {TXN_TYPES.map((t) => (
            <label key={t} className={`pressable relative flex h-9 cursor-pointer items-center justify-center rounded-lg text-[13px] font-medium capitalize transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ink ${
              type === t ? "text-ink" : "text-muted hover:text-ink"}`}>
              <input type="radio" name="type" value={t} checked={type === t} onChange={() => set("type", t)} className="sr-only" />
              {t}
            </label>
          ))}
        </div>
        {TYPE_HINT[type] && <p className="mt-2 text-[13px] text-muted">{TYPE_HINT[type]}</p>}
      </fieldset>

      <Field label="Date" className={extra} {...err("date")}><input type="date" {...bind("date")} /></Field>
      {/* autoFocus: the panel opens with the cursor here, so a phone shows the number pad. */}
      <Field label="Amount" {...err("amount")}><input inputMode="decimal" placeholder="12.50" autoFocus={!editing} {...bind("amount")} /></Field>
      {/* Right after Amount, so the suggested category below fills in as you type. */}
      <Field label="Description" wide>
        <input placeholder="Boba Guys" list={listId} autoComplete="off" {...bind("description")} />
        {/* Autocomplete from your past descriptions of this type. */}
        <datalist id={listId}>
          {history.filter((h) => h.type === type).map((h) => <option key={h.description} value={h.description} />)}
        </datalist>
      </Field>


      <Field label={type === "transfer" ? "From" : type === "expense" ? "Paid with" : "Into"} {...err("accountId")}>
        <Select {...bind("accountId")} placeholder="Choose account" options={accounts} />
      </Field>
      {type === "transfer" && (
        <Field label="To" {...err("toAccountId")}><Select {...bind("toAccountId")} placeholder="Choose account" options={accounts} /></Field>
      )}

      {type !== "transfer" && (
        <Field label={`${type === "expense" ? "Category" : "Category (optional)"}${v.suggested ? " · suggested" : ""}`} {...err("categoryId")}>
          <Select {...bind("categoryId")} placeholder="None" options={categories} />
        </Field>
      )}
      {type !== "transfer" && subs.length > 0 && (
        <Field label="Subcategory (optional)" className={extra}><Select {...bind("subcategoryId")} placeholder="None" options={subs} /></Field>
      )}

      {type === "income" && (
        <Field label="Source (optional)" className={extra}>
          <Select {...bind("incomeSource")} placeholder="None"
            options={INCOME_SOURCES.map((s) => ({ id: s, name: s.replace("_", " ") }))} />
        </Field>
      )}

      {type === "reimbursement" && (
        <Field label="Pays back (optional)" wide className={extra}>
          <Select {...bind("reimbursesId")} placeholder="Not linked"
            options={parents.map((p) => ({
              id: p.id,
              name: `${p.description || "Expense"}, ${p.date} (${p.owedBy ?? "someone"} owes ${formatCents(p.remainingCents)})`,
            }))} />
        </Field>
      )}

      {/* Only when a trip covers this date (or it's already linked), so it isn't noise the rest of the year. */}
      {(v.tripId || tripsOn(trips, v.date ?? "").length > 0) && (
        <Field label="Trip (optional)"><Select {...bind("tripId")} placeholder="Not on a trip"
          options={trips.filter((t) => t.id === v.tripId || tripsOn([t], v.date ?? "").length)} /></Field>
      )}

      {type === "expense" && (
        <label className={`flex items-center gap-2 text-sm sm:col-span-2 ${extra}`}>
          <input type="checkbox" checked={!!v.split} onChange={(e) => set("split", e.target.checked ? "1" : "")} className="size-4 accent-[var(--ink)]" />
          Split with others
        </label>
      )}
      {/* Opens downward slowly (rows 0fr → 1fr) instead of popping in. Disabled while shut, so its fields aren't sent. */}
      {type === "expense" && (
        <fieldset disabled={!v.split} className={`grid transition-[grid-template-rows,opacity,margin] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] sm:col-span-2 ${
          v.split ? "grid-rows-[1fr] opacity-100" : "-mt-3.5 grid-rows-[0fr] opacity-0"} ${extra}`}>
          <div className="grid min-h-0 grid-cols-1 gap-x-4 gap-y-3.5 overflow-hidden sm:grid-cols-2">
            <Field label="People (including me)"><input type="number" min={2} placeholder="3" {...bind("people")} /></Field>
            <Field label="They owe me"><input inputMode="decimal" placeholder="40.00" {...bind("owed")} /></Field>
            <Field label="Owed by" wide><input placeholder="Alex, Sam" {...bind("owedBy")} /></Field>
          </div>
        </fieldset>
      )}

      <button type="button" onClick={() => setMore(!more)} className="justify-self-start py-1 text-sm text-muted sm:hidden">
        {more ? "Fewer options ▴" : "More options ▾"}
      </button>

      <div className="mt-1 flex items-center gap-2 sm:col-span-2">
        <button type="submit" disabled={pending}
          className="h-11 flex-1 rounded-xl bg-ink px-5 font-semibold text-canvas disabled:opacity-50 sm:flex-none">
          {pending ? "Saving…" : editing ? "Save" : "Add"}
        </button>
        <button type="button" onClick={editing ? onDone : () => { setV({ ...blank, type }); setErrors({}); }}
          className="h-11 rounded-xl px-4 font-medium text-muted hover:bg-line/60 hover:text-ink">
          {editing ? "Cancel" : "Clear"}
        </button>
        {state && (
          <p role="status" className={`text-sm ${state.ok ? "text-back" : "text-[var(--danger)]"}`}>{state.message}</p>
        )}
      </div>
    </form>
  );
}

/** A label above one input, and the fix-it message under it when there is one. `wide` spans both columns on
 *  desktop; `className` e.g. hides it on a phone. The input points at the message with aria-describedby. */
function Field({ label, wide, className = "", error, errorId, children }: {
  label: string; wide?: boolean; className?: string; error?: string; errorId?: string; children: React.ReactNode;
}) {
  return (
    <div className={`flex flex-col gap-1.5 ${wide ? "sm:col-span-2" : ""} ${className}`}>
      <label className="flex flex-col gap-1.5 text-[13px] font-medium text-muted">{label}{children}</label>
      {error && (
        <p id={errorId} className="flex items-center gap-1.5 text-[13px] text-[var(--danger)]">
          <svg aria-hidden width="14" height="14" viewBox="0 0 20 20" fill="currentColor"><path d="M10 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm-.9 4h1.8v5.2H9.1zm0 6.8h1.8v1.8H9.1z" /></svg>
          {error}
        </p>
      )}
    </div>
  );
}

/** A dropdown with a blank first option. */
function Select({ options, placeholder, ...rest }: { options: Opt[]; placeholder: string } & React.ComponentProps<"select">) {
  return (
    <select {...rest}>
      <option value="">{placeholder}</option>
      {options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
    </select>
  );
}
