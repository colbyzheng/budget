"use client";
import { startTransition, useActionState, useId, useState, type FormEvent } from "react";
import { centsToInput, formatCents, parseCents, splitOwed } from "@/lib/money";
import { rankParents, type OwedExpense } from "@/lib/parents";
import { suggestCategory, type PastEntry } from "@/lib/suggest";
import { INCOME_SOURCES, TXN_TYPES, type TxnType } from "@/lib/txn-input";
import { createTransaction, updateTransaction, type ActionState } from "./actions";

type Opt = { id: string; name: string };
type Props = {
  accounts: Opt[];
  categories: Opt[];
  subcategories: (Opt & { categoryId: string })[];
  owed: OwedExpense[];
  history: PastEntry[];
  today: string;
  // Edit mode (the table's ⋯ button): start from a saved row, save over it, then close (Colby, Dec 4).
  editing?: { id: string; fields: Record<string, string> };
  onDone?: () => void;
};

// Cleared after each save (unique per receipt). Everything else stays for the next entry (Colby, Dec 4).
const PER_RECEIPT = ["amount", "description", "split", "people", "owed", "owedBy", "reimbursesId"];

const inputCls = "w-full rounded border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700";

export function EntryForm({ accounts, categories, subcategories, owed, history, today, editing, onDone }: Props) {
  const listId = useId(); // the Add panel and ⋯ edit can both be on the page: ids must differ
  const blank = { type: "expense", date: today };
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
  const set = (name: string, value: string) =>
    setV((old) => {
      const next = { ...old, [name]: value };
      if (name === "categoryId") Object.assign(next, { subcategoryId: "", suggested: "" }); // your pick; no Boba under Transport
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
  // Props for a controlled input/select: one line per field instead of repeating name/value/onChange.
  const bind = (name: string) => ({
    name,
    value: v[name] ?? "",
    onChange: (e: { target: { value: string } }) => set(name, e.target.value),
    className: inputCls,
  });

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); // we decide what clears, not the browser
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
    <form onSubmit={onSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <fieldset className="flex flex-wrap gap-2 sm:col-span-2">
        {TXN_TYPES.map((t) => (
          <label key={t} className={`cursor-pointer rounded-full border px-3 py-1 text-sm capitalize ${type === t ? "border-zinc-900 bg-zinc-900 text-white dark:border-white dark:bg-white dark:text-black" : "border-zinc-300 dark:border-zinc-700"}`}>
            <input type="radio" name="type" value={t} checked={type === t} onChange={() => set("type", t)} className="sr-only" />
            {t}
          </label>
        ))}
      </fieldset>

      <Field label="Date" className={extra}><input type="date" required {...bind("date")} /></Field>
      {/* autoFocus: the panel opens with the cursor here, so a phone shows the number pad. */}
      <Field label="Amount"><input inputMode="decimal" placeholder="12.50" required autoFocus={!editing} {...bind("amount")} /></Field>
      {/* Right after Amount, so the suggested category below fills in as you type. */}
      <Field label="Description" wide>
        <input placeholder="Boba Guys" list={listId} autoComplete="off" {...bind("description")} />
        {/* Autocomplete from your past descriptions of this type. */}
        <datalist id={listId}>
          {history.filter((h) => h.type === type).map((h) => <option key={h.description} value={h.description} />)}
        </datalist>
      </Field>


      <Field label={type === "transfer" ? "From" : type === "expense" ? "Paid with" : "Into"}>
        <Select {...bind("accountId")} required placeholder="Choose account" options={accounts} />
      </Field>
      {type === "transfer" && (
        <Field label="To"><Select {...bind("toAccountId")} required placeholder="Choose account" options={accounts} /></Field>
      )}

      {type !== "transfer" && (
        <Field label={`${type === "expense" ? "Category" : "Category (optional)"}${v.suggested ? " · suggested" : ""}`}>
          <Select {...bind("categoryId")} required={type === "expense"} placeholder="None" options={categories} />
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

      {type === "expense" && (
        <label className={`flex items-center gap-2 text-sm sm:col-span-2 ${extra}`}>
          <input type="checkbox" checked={!!v.split} onChange={(e) => set("split", e.target.checked ? "1" : "")} />
          Split with others
        </label>
      )}
      {type === "expense" && v.split && (
        <div className={`contents ${extra}`}>
          <Field label="People (including me)"><input type="number" min={2} placeholder="3" {...bind("people")} /></Field>
          <Field label="They owe me"><input inputMode="decimal" placeholder="40.00" {...bind("owed")} /></Field>
          <Field label="Owed by" wide><input placeholder="Alex, Sam" {...bind("owedBy")} /></Field>
        </div>
      )}

      <button type="button" onClick={() => setMore(!more)} className="text-left text-sm text-zinc-500 sm:hidden">
        {more ? "Fewer options ▴" : "More options ▾"}
      </button>

      <div className="flex items-center gap-3 sm:col-span-2">
        <button type="submit" disabled={pending}
          className="rounded bg-zinc-900 px-4 py-2 text-white disabled:opacity-50 dark:bg-white dark:text-black">
          {pending ? "Saving…" : editing ? "Save" : "Add"}
        </button>
        <button type="button" onClick={editing ? onDone : () => setV({ ...blank, type })}
          className="rounded border border-zinc-300 px-4 py-2 dark:border-zinc-700">
          {editing ? "Cancel" : "Clear"}
        </button>
        {state && (
          <p role="status" className={`text-sm ${state.ok ? "text-emerald-600" : "text-red-600"}`}>{state.message}</p>
        )}
      </div>
    </form>
  );
}

/** A label wrapped around one input. `wide` spans both columns on desktop; `className` e.g. hides it on a phone. */
function Field({ label, wide, className = "", children }: { label: string; wide?: boolean; className?: string; children: React.ReactNode }) {
  return <label className={`flex flex-col gap-1 text-sm ${wide ? "sm:col-span-2" : ""} ${className}`}>{label}{children}</label>;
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
