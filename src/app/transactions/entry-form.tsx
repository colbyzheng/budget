"use client";
import { startTransition, useActionState, useId, useRef, useState, type FormEvent } from "react";
import { centsToInput, formatCents, parseCents, splitOwed } from "@/lib/money";
import { rankParents, type OwedExpense } from "@/lib/parents";
import { suggestCategory, type PastEntry } from "@/lib/suggest";
import { categoryColor } from "@/lib/category-color";
import { INCOME_SOURCES, TXN_TYPES, type TxnType } from "@/lib/txn-input";
import { createTransaction, updateTransaction, type ActionState } from "./actions";

type Opt = { id: string; name: string };
/** A past transaction the Add panel offers to repeat. */
type Recent = { id: string; type: TxnType; date: string; amountCents: number; description: string; accountId: string;
  toAccountId: string | null; categoryId: string | null; subcategoryId: string | null };
type Group = Opt & { startDate: string; endDate: string | null };
/** Events or chapters running on `date` (a chapter with no end is still going). */
const eventsOn = (groups: Group[], date: string) => groups.filter((t) => t.startDate <= date && (!t.endDate || date <= t.endDate));
type Props = {
  accounts: Opt[];
  categories: Opt[];
  subcategories: (Opt & { categoryId: string })[];
  owed: OwedExpense[];
  history: PastEntry[];
  events: Group[];
  chapters: Group[];
  today: string;
  recent?: Recent[];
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

export function EntryForm({ accounts, categories, subcategories, owed, history, events, chapters, today, recent = [], editing, onDone }: Props) {
  const listId = useId(); // the Add panel and ⋯ edit can both be on the page: ids must differ
  const form = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<Record<string, string>>({}); // shown after a Save/Add that didn't pass
  // During an event, new entries start linked to it (you can clear it).
  const blank = { type: "expense", date: today, eventId: eventsOn(events, today)[0]?.id ?? "", chapterId: eventsOn(chapters, today)[0]?.id ?? "" };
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
      // A new date outside the chosen event moves it to the event on that date, if any.
      if (name === "date" && !eventsOn(events, value).some((t) => t.id === next.eventId)) next.eventId = eventsOn(events, value)[0]?.id ?? "";
      if (name === "date" && !eventsOn(chapters, value).some((t) => t.id === next.chapterId)) next.chapterId = eventsOn(chapters, value)[0]?.id ?? "";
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
  const chips = (name: string) => ({
    name, value: v[name] ?? "", onPick: (x: string) => set(name, x),
    invalid: !!errors[name], describedBy: errors[name] ? errId(name) : undefined,
  });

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

  const coversDate = (g: Group) => eventsOn([g], v.date ?? "").length > 0;
  // Groups on today's date first (with a dot), then the rest; you can pick any (a flight booked weeks early).
  const groupChoices = (list: Group[]) => [...list].sort((a, b) => Number(coversDate(b)) - Number(coversDate(a)))
    .map((g) => ({ id: g.id, name: g.name, dot: coversDate(g) ? "var(--back)" : undefined }));
  const amountCents = parseCents(v.amount ?? "");
  // Tapping a recent row copies it into the form, dated today-or-whatever-date-is-picked.
  const repeat = (r: Recent) => {
    setErrors({});
    setV((old) => ({ ...old, type: r.type, amount: centsToInput(r.amountCents), description: r.description, accountId: r.accountId,
      toAccountId: r.toAccountId ?? "", categoryId: r.categoryId ?? "", subcategoryId: r.subcategoryId ?? "", suggested: "" }));
  };
  const accountName = new Map(accounts.map((a) => [a.id, a.name]));
  const catName = new Map(categories.map((c) => [c.id, c.name]));
  const typed = (v.description ?? "").trim().toLowerCase();
  const shown = editing ? [] : recent.filter((r) => !typed || r.description.toLowerCase().includes(typed));

  return (
    // noValidate: our own messages under each field replace the browser's "Please fill out this field" bubble.
    <form ref={form} noValidate onSubmit={onSubmit} className="grid grid-cols-1 gap-x-4 gap-y-5 sm:grid-cols-2">
      {shown.length > 0 && (
        <section aria-label="Recent" className="sm:col-span-2">
          <h3 className="mb-1.5 text-[13px] font-medium text-muted">Recent</h3>
          <ul className="max-h-44 overflow-y-auto overscroll-contain rounded-xl shadow-[inset_0_0_0_1px_var(--line)] [scrollbar-width:thin]">
            {shown.map((r) => (
              <li key={r.id}>
                <button type="button" onClick={() => repeat(r)}
                  className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-line/40 focus-visible:bg-line/50 focus-visible:outline-none pointer-coarse:py-3">
                  <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: r.categoryId ? categoryColor(catName.get(r.categoryId) ?? "") : "var(--muted)" }} />
                  <span className="min-w-0 flex-1 truncate font-medium">{r.description}</span>
                  <span className="hidden shrink-0 text-muted sm:inline">{accountName.get(r.accountId)}</span>
                  <span className={`amount w-20 shrink-0 text-right tabular-nums ${r.type === "expense" || r.type === "transfer" ? "" : "text-back"}`}>
                    {r.type === "expense" || r.type === "transfer" ? "" : "+"}{formatCents(r.amountCents)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {/* One raised thumb slides to the chosen type (iOS segmented control). Gapless grid, so moving by
          its own width (100%) lands exactly on the next cell: column = i % 2 on a phone, i on desktop. */}
      <fieldset className="sm:col-span-2">
        <legend className="sr-only">Type</legend>
        <div className="relative grid grid-cols-2 rounded-xl bg-line/70 p-1 sm:grid-cols-4"
          style={{ "--i": TXN_TYPES.indexOf(type), "--col": TXN_TYPES.indexOf(type) % 2, "--row": Math.floor(TXN_TYPES.indexOf(type) / 2) } as React.CSSProperties}>
          <span aria-hidden className="absolute left-1 top-1 h-[calc(50%-4px)] w-[calc(50%-4px)] translate-x-[calc(var(--col)*100%)] translate-y-[calc(var(--row)*100%)] slide rounded-lg bg-surface shadow-sm sm:h-[calc(100%-8px)] sm:w-[calc(25%-2px)] sm:translate-x-[calc(var(--i)*100%)] sm:translate-y-0" />
          {TXN_TYPES.map((t) => (
            <label key={t} className={`pressable relative flex h-9 cursor-pointer pointer-coarse:h-11 items-center justify-center rounded-lg text-[13px] font-medium capitalize transition-colors duration-300 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ink ${
              type === t ? "text-ink" : "text-muted hover:text-ink"}`}>
              <input type="radio" name="type" value={t} checked={type === t} onChange={() => set("type", t)} className="sr-only" />
              {t}
            </label>
          ))}
        </div>
      </fieldset>

      {/* The amount is the point of the form, so it's the biggest thing on it (Cash App / Apple Pay). */}
      <div className="flex flex-col items-center gap-1 sm:col-span-2">
        <label className={`flex items-baseline justify-center rounded-2xl px-4 py-1 font-bold tracking-tight transition-colors focus-within:bg-line/40 ${errors.amount ? "text-[var(--danger)]" : amountCents ? "text-ink" : "text-muted/60"}`}>
          <span className="text-3xl">$</span>
          {/* autoFocus: the panel opens with the cursor here, so a phone shows the number pad. */}
          <input inputMode="decimal" placeholder="0.00" autoFocus={!editing} aria-label="Amount" {...bind("amount")}
            className="w-[6ch] bg-transparent text-center text-5xl tabular-nums outline-none placeholder:text-muted/40 [field-sizing:content] min-w-[4ch]" />
        </label>
        {errors.amount && <p id={errId("amount")} className="text-[13px] text-[var(--danger)]">{errors.amount}</p>}
        {/* Right after Amount, so the suggested category below fills in as you type. */}
        <input placeholder={type === "income" ? "From where?" : "What was it?"} aria-label="Description" list={listId} autoComplete="off" {...bind("description")}
          className="h-10 w-full max-w-sm rounded-full bg-transparent px-4 text-center text-base outline-none placeholder:text-muted hover:bg-line/30 focus:bg-line/40" />
        <datalist id={listId}>
          {history.filter((h) => h.type === type).map((h) => <option key={h.description} value={h.description} />)}
        </datalist>
        <input type="date" aria-label="Date" {...bind("date")}
          className={`mt-1 h-8 rounded-full bg-line/50 px-3 text-sm text-muted outline-none focus:bg-line ${extra}`} />
        {errors.date && <p id={errId("date")} className="text-[13px] text-[var(--danger)]">{errors.date}</p>}
      </div>

      {type !== "transfer" && (
        <Field group wide label={`${type === "expense" ? "Category" : "Category (optional)"}${v.suggested ? " · suggested" : ""}`} {...err("categoryId")}>
          <Chips {...chips("categoryId")} options={categories.map((c) => ({ ...c, dot: categoryColor(c.name) }))} />
        </Field>
      )}
      {type !== "transfer" && subs.length > 0 && (
        <Field group wide label="Subcategory (optional)" className={extra}><Chips {...chips("subcategoryId")} options={subs} optional /></Field>
      )}

      <Field group wide label={type === "transfer" ? "From" : type === "expense" ? "Paid with" : "Into"} {...err("accountId")}>
        <Chips {...chips("accountId")} options={accounts} />
      </Field>
      {type === "transfer" && (
        <Field group wide label="To" {...err("toAccountId")}><Chips {...chips("toAccountId")} options={accounts.filter((a) => a.id !== v.accountId)} /></Field>
      )}

      {type === "income" && (
        <Field group wide label="Source (optional)" className={extra}>
          <Chips {...chips("incomeSource")} optional options={INCOME_SOURCES.map((s) => ({ id: s, name: s.replace("_", " ") }))} />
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

      {/* Events and chapters: always offered when you have any; the ones running on this date come first. */}
      {events.length > 0 && (
        <Field group label="Event (optional)" className={extra}><Chips {...chips("eventId")} optional options={groupChoices(events)} /></Field>
      )}
      {chapters.length > 0 && (
        <Field group label="Chapter (optional)" className={extra}><Chips {...chips("chapterId")} optional options={groupChoices(chapters)} /></Field>
      )}

      {/* The switch and the fields it opens are one block, so a closed section leaves no gap. The fields open
          downward slowly (rows 0fr → 1fr). Disabled while shut, so they aren't sent. */}
      {type === "expense" && (
        <div className={`sm:col-span-2 ${extra}`}>
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl bg-line/40 px-4 py-3 text-sm font-medium">
            Split with others
            {/* A switch, not a checkbox: it turns a section on (iOS). */}
            <input type="checkbox" role="switch" checked={!!v.split} onChange={(e) => set("split", e.target.checked ? "1" : "")}
              className="relative h-6 w-10 shrink-0 cursor-pointer appearance-none rounded-full bg-muted/45 transition-colors before:absolute before:left-0.5 before:top-0.5 before:size-5 before:rounded-full before:bg-white before:shadow before:transition-transform checked:bg-[var(--back)] checked:before:translate-x-4" />
          </label>
          <div className={`grid transition-[grid-template-rows,opacity] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] ${v.split ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
            <div className="min-h-0 overflow-hidden">
              <fieldset disabled={!v.split} className="grid min-w-0 grid-cols-1 gap-x-4 gap-y-3.5 pt-4 sm:grid-cols-2">
                <Field label="People (including me)"><input type="number" min={2} placeholder="3" {...bind("people")} /></Field>
                <Field label="They owe me"><input inputMode="decimal" placeholder="40.00" {...bind("owed")} /></Field>
                <Field label="Owed by" wide><input placeholder="Alex, Sam" {...bind("owedBy")} /></Field>
              </fieldset>
            </div>
          </div>
        </div>
      )}

      <button type="button" onClick={() => setMore(!more)} className="justify-self-center rounded-full px-3 py-1 text-sm text-muted hover:bg-line/50 sm:hidden">
        {more ? "Fewer options" : "Date, event, split…"}
      </button>

      <div className="flex items-center gap-2 sm:col-span-2">
        <button type="submit" disabled={pending}
          className="h-12 flex-1 rounded-2xl bg-ink px-5 text-base font-semibold text-canvas disabled:opacity-50">
          {pending ? "Saving…" : editing ? "Save" : amountCents ? `Add ${formatCents(amountCents)}` : "Add"}
        </button>
        <button type="button" onClick={editing ? onDone : () => { setV(blank); setErrors({}); }}
          className="h-12 rounded-2xl px-4 font-medium text-muted hover:bg-line/60 hover:text-ink">
          {editing ? "Cancel" : "Clear"}
        </button>
      </div>
      {state && (
        <p role="status" className={`-mt-2 text-center text-sm sm:col-span-2 ${state.ok ? "text-back" : "text-[var(--danger)]"}`}>{state.message}</p>
      )}
    </form>
  );
}

type ChipOpt = Opt & { dot?: string };
/** One-tap choices instead of a dropdown (when the list is short enough to see at once). Real radio buttons,
 *  so the form sends them and arrow keys move between them. `optional` adds a "None" chip. */
function Chips({ name, value, onPick, options, optional, invalid, describedBy }: {
  name: string; value: string; onPick: (v: string) => void; options: ChipOpt[]; optional?: boolean; invalid?: boolean; describedBy?: string;
}) {
  const all: ChipOpt[] = optional ? [{ id: "", name: "None" }, ...options] : options;
  return (
    <div role="radiogroup" aria-invalid={invalid || undefined} aria-describedby={describedBy} className="flex flex-wrap gap-1.5">
      {all.map((o) => {
        const on = value === o.id;
        return (
          <label key={o.id || "none"} className={`pressable flex h-9 cursor-pointer items-center gap-2 rounded-full pointer-coarse:h-11 px-3.5 text-sm font-medium transition-[background-color,box-shadow,color] duration-150 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink ${
            on ? "bg-ink text-canvas" : invalid ? "bg-surface text-ink shadow-[inset_0_0_0_1.5px_var(--danger)]" : "bg-surface text-ink shadow-[inset_0_0_0_1px_var(--line)] hover:shadow-[inset_0_0_0_1px_var(--muted)]"}`}>
            <input type="radio" name={name} value={o.id} checked={on} onChange={() => onPick(o.id)} className="sr-only" />
            {o.dot && <span aria-hidden className={`size-2.5 rounded-full ${on ? "ring-2 ring-canvas/70" : ""}`} style={{ background: o.dot }} />}
            {o.name}
          </label>
        );
      })}
    </div>
  );
}

/** A label above one input, and the fix-it message under it when there is one. `wide` spans both columns on
 *  desktop; `className` e.g. hides it on a phone. The input points at the message with aria-describedby. */
function Field({ label, wide, group, className = "", error, errorId, children }: {
  label: string; wide?: boolean; group?: boolean; className?: string; error?: string; errorId?: string; children: React.ReactNode;
}) {
  // Chips are a group of choices, so they get a fieldset + legend; a single input gets a wrapping label.
  const Wrap = group ? "fieldset" : "label";
  const Title = group ? "legend" : "span";
  return (
    <div className={`flex flex-col gap-1.5 ${wide ? "sm:col-span-2" : ""} ${className}`}>
      <Wrap className="flex min-w-0 flex-col gap-1.5 text-[13px] font-medium text-muted"><Title className={group ? "mb-1.5 p-0" : undefined}>{label}</Title>{children}</Wrap>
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
