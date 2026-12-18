"use client";
import { useActionState, useEffect, useState, useTransition } from "react";
import { categoryColor } from "@/lib/category-color";
import { formatCents } from "@/lib/money";
import { card, cardTitle } from "../../dashboard/ui";
import { Icon } from "../../ui-icon";
import { createRule, deleteRule, previewRule } from "./actions";

const field = "h-11 min-w-0 rounded-xl bg-surface px-3 text-base shadow-[inset_0_0_0_1px_var(--line)] outline-none focus:shadow-[inset_0_0_0_1.5px_var(--ink)]";
const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const moneyIn = (t: string) => t === "income" || t === "reimbursement"; // "+" only means money in
type Preview = Awaited<ReturnType<typeof previewRule>>;

/** New rule on the left with a live count of what it would match (and the newest few); your rules as a list on the right.
 *  On a phone they stack. */
export function RuleEditor({ rules, categories }: { rules: { id: string; match: string; category: string }[]; categories: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState(createRule, null);
  const [, start] = useTransition();
  const [match, setMatch] = useState("");
  const [preview, setPreview] = useState<Preview>(null);
  useEffect(() => { // ask once typing pauses (250ms, like Transactions' search); a stale answer is dropped
    let live = true;
    const t = setTimeout(async () => { const p = match.length < 2 ? null : await previewRule(match); if (live) setPreview(p); }, 250); // under 2 characters: no lookup, preview is null
    return () => { live = false; clearTimeout(t); };
  }, [match]);
  const [seen, setSeen] = useState(state); // saved: clear the word (and so the preview) with the rest of the form
  if (state !== seen) { setSeen(state); if (state?.ok) setMatch(""); }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-2">
      <section className={card}>
        <h2 className={cardTitle}>New rule</h2>
        <form action={action} className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_12rem_auto]">
          <input name="match" value={match} onChange={(e) => setMatch(e.target.value)} placeholder="Description contains…" aria-label="Description contains" autoComplete="off" className={field} />
          <select name="categoryId" required defaultValue="" aria-label="Category" className={`${field} has-[option[value='']:checked]:text-muted`}>
            <option value="" disabled>Category</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <button disabled={pending} className="pressable h-11 rounded-xl bg-ink px-5 font-semibold text-canvas disabled:opacity-50">Add</button>
          {state && !state.ok && <p role="status" className="text-sm text-[var(--danger)] sm:col-span-3">{state.message}</p>}
        </form>
        {preview && (
          <div className="mt-6" aria-live="polite">
            <p className="text-sm font-medium"><span className="text-2xl font-semibold tabular-nums">{preview.count}</span> <span className="text-muted">{preview.count === 1 ? "match" : "matches"}</span></p>
            {preview.rows.length > 0 && (
              <ul className="mt-2 divide-y divide-line">
                {preview.rows.map((r) => (
                  <li key={r.id} className="flex items-center gap-3 py-2.5 text-sm">
                    <span className="w-12 shrink-0 tabular-nums text-muted">{day(r.date)}</span>
                    <span className="min-w-0 flex-1 truncate font-medium">{r.description}</span>
                    <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: categoryColor(r.category ?? "") }} title={r.category ?? undefined} />
                    <span className={`amount w-20 shrink-0 text-right tabular-nums ${moneyIn(r.type) ? "text-back" : ""}`}>{moneyIn(r.type) ? "+" : ""}{formatCents(r.cents)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      <section className={card}>
        <div className="flex items-baseline justify-between gap-3">
          <h2 className={cardTitle}>Rules</h2>
          <span className="text-sm tabular-nums text-muted">{rules.length}</span>
        </div>
        {rules.length === 0 ? <p className="mt-6 text-center text-muted">No rules yet</p> : (
          <ul className="mt-2 divide-y divide-line">
            {rules.map((r) => (
              <li key={r.id} className="group flex min-h-11 items-center gap-3 py-1.5 text-sm">
                <span className="min-w-0 flex-1 truncate font-medium">{r.match}</span>
                <span className="flex shrink-0 items-center gap-2 text-muted"><span aria-hidden className="size-2 rounded-full" style={{ background: categoryColor(r.category) }} />{r.category}</span>
                <button type="button" aria-label={`Delete rule ${r.match}`} onClick={() => start(() => deleteRule(r.id))}
                  className="tap -mr-2 flex size-9 shrink-0 items-center justify-center rounded-full text-muted hover:bg-line/60 hover:text-ink">
                  <Icon size={12} d="M5 5l10 10M15 5L5 15" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
