"use client";
import { useActionState, useTransition } from "react";
import { categoryColor } from "@/lib/category-color";
import { card } from "../../dashboard/ui";
import { Icon } from "../../ui-icon";
import { createRule, deleteRule } from "./actions";

const field = "h-11 rounded-xl bg-surface px-3 text-base shadow-[inset_0_0_0_1px_var(--line)] outline-none focus:shadow-[inset_0_0_0_1.5px_var(--ink)]";

/** Each rule reads as a sentence: "SEPTA → Transport". Add one in the row on top; ✕ removes it. Rules sit as tiles, several across on a wide screen. */
export function RuleEditor({ rules, categories }: { rules: { id: string; match: string; category: string }[]; categories: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState(createRule, null);
  const [, start] = useTransition();
  return (
    <>
      <form action={action} className={`${card} flex flex-wrap items-center gap-2`}>
        <input name="match" placeholder="Description contains…" aria-label="Description contains" className={`${field} min-w-40 flex-1 lg:max-w-md`} />
        <span aria-hidden className="text-muted">→</span>
        <select name="categoryId" required defaultValue="" aria-label="Category" className={`${field} has-[option[value='']:checked]:text-muted`}>
          <option value="" disabled>Category</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <button disabled={pending} className="h-11 rounded-xl bg-ink px-5 font-semibold text-canvas disabled:opacity-50">Add</button>
        {state && !state.ok && <p role="status" className="w-full text-sm text-[var(--danger)]">{state.message}</p>}
      </form>
      {rules.length > 0 && (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {rules.map((r) => (
            <li key={r.id} className="flex items-center gap-3 rounded-2xl bg-surface py-2.5 pl-4 pr-2 text-sm">
              <span className="min-w-0 flex-1 truncate font-medium">{r.match}</span>
              <span className="flex items-center gap-2 text-muted"><span aria-hidden className="size-2 rounded-full" style={{ background: categoryColor(r.category) }} />{r.category}</span>
              <button type="button" aria-label={`Delete rule ${r.match}`} onClick={() => start(() => deleteRule(r.id))}
                className="tap flex size-8 items-center justify-center rounded-full text-muted hover:bg-line/60 hover:text-ink">
                <Icon size={12} d="M5 5l10 10M15 5L5 15" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
