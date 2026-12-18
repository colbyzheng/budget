"use client";
import { useState, useTransition } from "react";
import { budgetUse } from "@/lib/budgets";
import { categoryColor } from "@/lib/category-color";
import { centsToInput, formatCents } from "@/lib/money";
import { card } from "../dashboard/ui";
import { BudgetBar } from "../dashboard/budget-bar";
import { setBudget } from "./actions";

type Row = { id: string; name: string; spentCents: number; limitCents: number | null };

/** 30000 → "300", 1250 → "12.50": what the limit box shows. */
const asInput = (cents: number | null) => (cents == null ? "" : cents % 100 ? centsToInput(cents) : String(cents / 100));

/** One row per category: name, spent / limit (type to change, clear to remove), then a bar and what's left. */
export function BudgetList({ month, categories }: { month: string; categories: Row[] }) {
  return (
    <ul className={`${card} grid !py-1 lg:grid-cols-2 lg:gap-x-12`} aria-label={`${month} budgets`}>
      {categories.map((c) => <BudgetRow key={`${c.id}-${c.limitCents}`} row={c} />)}
    </ul>
  );
}

function BudgetRow({ row }: { row: Row }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const save = (input: HTMLInputElement) => {
    if (input.value.trim() === asInput(row.limitCents)) return;
    start(async () => {
      const problem = await setBudget(row.id, input.value);
      setError(problem);
      if (problem) input.value = asInput(row.limitCents);
    });
  };
  return (
    // A line above every row but the first (both first rows in two columns).
    <li className="border-t border-line py-3 first:border-t-0 lg:[&:nth-child(2)]:border-t-0">
      <div className="flex items-center gap-3">
        <span className="flex min-w-0 flex-1 items-center gap-2.5 font-medium">
          <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: categoryColor(row.name) }} />
          <span className="truncate">{row.name}</span>
        </span>
        <span className={`amount tabular-nums ${row.spentCents < 0 ? "text-back" : ""}`}>
          {row.spentCents < 0 ? `+${formatCents(-row.spentCents)}` : formatCents(row.spentCents)}
        </span>
        <span aria-hidden className="text-muted">/</span>
        <label className="flex items-center rounded-lg bg-canvas pl-2 shadow-[inset_0_0_0_1px_var(--line)] transition-shadow hover:shadow-[inset_0_0_0_1px_var(--muted)] focus-within:shadow-[inset_0_0_0_1.5px_var(--ink)]">
          <span className="text-muted">$</span>
          <input defaultValue={asInput(row.limitCents)} inputMode="decimal" placeholder="None" aria-label={`${row.name} budget`}
            disabled={pending} aria-invalid={!!error}
            onBlur={(e) => save(e.currentTarget)}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
              if (e.key === "Escape") { e.currentTarget.value = asInput(row.limitCents); setError(null); e.currentTarget.blur(); }
            }}
            className="amount h-9 w-20 bg-transparent pr-2 text-right tabular-nums outline-none placeholder:text-muted pointer-coarse:h-11" />
        </label>
      </div>
      {error && <p role="alert" className="mt-1 text-right text-xs text-[var(--danger)]">{error}</p>}
      {row.limitCents != null && <BudgetBar name={row.name} {...budgetUse(row.limitCents, row.spentCents)} />}
    </li>
  );
}
