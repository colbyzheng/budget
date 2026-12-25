"use client";
import { useState, useTransition } from "react";
import { budgetUse } from "@/lib/budgets";
import { categoryColor } from "@/lib/category-color";
import { centsToInput, formatCents } from "@/lib/money";
import { card, cardTitle } from "../dashboard/ui";
import { BudgetBar } from "../dashboard/budget-bar";
import { Swipe } from "../swipe";
import { setBudget } from "./actions";

type Row = { id: string; name: string; spentCents: number; limitCents: number | null };

/** 30000 → "300", 1250 → "12.50": what the limit box shows. */
const asInput = (cents: number | null) => (cents == null ? "" : cents % 100 ? centsToInput(cents) : String(cents / 100));

/** Rows like Year's "Where it went": categories with a limit (spent / limit and a bar marked at the limit), then
 *  those without one, no bar. Every limit is typed in place; clearing it removes the limit. */
export function BudgetList({ categories }: { categories: Row[] }) {
  const limited = categories.filter((c) => c.limitCents != null);
  const open = categories.filter((c) => c.limitCents == null);
  return (
    <Swipe count={open.length ? 2 : 1} label="Categories" className="max-sm:mt-6">
    <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-4 max-sm:contents lg:grid-cols-3">
      <section className={`${card} swipe-item ${open.length ? "lg:col-span-2" : "lg:col-span-3"}`}>
        <h2 className={cardTitle}>Limits</h2>
        <ol className="mt-4 grid gap-x-12 gap-y-1 sm:grid-cols-2 sm:gap-y-4">{limited.map((c) => <BudgetRow key={`${c.id}-${c.limitCents}`} row={c} />)}</ol>
      </section>
      {open.length > 0 && (
        <section className={`${card} swipe-item`}>
          <h2 className={cardTitle}>No limit</h2>
          <ol className="mt-4 space-y-1 sm:space-y-4">{open.map((c) => <BudgetRow key={`${c.id}-none`} row={c} />)}</ol>
        </section>
      )}
    </div>
    </Swipe>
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
  const over = row.limitCents != null && row.spentCents > row.limitCents;
  return (
    <li>
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="flex min-w-0 items-center gap-2 font-medium">
          <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: categoryColor(row.name) }} />
          <span className="truncate">{row.name}</span>
        </span>
        <span className="amount flex shrink-0 items-center tabular-nums">
          <span className={over ? "font-medium text-[var(--danger)]" : row.spentCents < 0 ? "text-back" : ""}>
            {row.spentCents < 0 ? `+${formatCents(-row.spentCents)}` : formatCents(row.spentCents)}
          </span>
          <span aria-hidden className="mx-1.5 text-muted">/</span>
          {/* Reads as plain text until pointed at or focused: the limit is edited where it's shown. */}
          <label className="group/limit flex h-7 cursor-text items-center rounded-md px-1 text-muted transition-colors hover:bg-line/50 focus-within:bg-line/60 focus-within:text-ink pointer-coarse:h-11 pointer-coarse:min-w-16 pointer-coarse:justify-end">
            <span className="group-has-[input:placeholder-shown]/limit:hidden">$</span>
            <input defaultValue={asInput(row.limitCents)} inputMode="decimal" placeholder="—" aria-label={`${row.name} limit`}
              disabled={pending} aria-invalid={!!error}
              onBlur={(e) => save(e.currentTarget)}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.currentTarget.blur();
                if (e.key === "Escape") { e.currentTarget.value = asInput(row.limitCents); setError(null); e.currentTarget.blur(); }
              }}
              className="min-w-[2ch] bg-transparent pointer-coarse:h-full text-right tabular-nums outline-none [field-sizing:content] placeholder:text-muted" />
          </label>
        </span>
      </div>
      {error && <p role="alert" className="mt-1 text-right text-xs text-[var(--danger)]">{error}</p>}
      {row.limitCents != null && <BudgetBar name={row.name} {...budgetUse(row.limitCents, row.spentCents)} />}
    </li>
  );
}
