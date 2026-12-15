"use client";
import Link from "next/link";
import { useState } from "react";
import { formatCents } from "@/lib/money";
import type { CategorySpending } from "@/lib/spending";

type Props = { month: string; rows: CategorySpending[] };
const VIEWS = { net: "Net", split: "Spent & back" } as const;

/** The month's spending per category, one bar each. "Spent & back" shows the paid-back part of a bar lighter
 *  (Colby, Dec 15). A category that got more back than it spent sits at the bottom in green. */
export function CategoryBreakdown({ month, rows }: Props) {
  const [view, setView] = useState<keyof typeof VIEWS>("net");
  const total = rows.reduce((t, r) => t + r.spentCents, 0);
  const back = rows.reduce((t, r) => t + r.reimbursedCents, 0);
  const longest = Math.max(1, ...rows.map((r) => (view === "split" ? r.expenseCents : r.spentCents)));
  const pct = (cents: number) => `${Math.max(0, (cents / longest) * 100)}%`;

  return (
    <section>
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <p className="text-sm text-zinc-500">Spent</p>
          <p className="text-4xl font-semibold tabular-nums tracking-tight">{formatCents(total)}</p>
          {back > 0 && <p className="mt-1 text-sm text-zinc-500 tabular-nums">{formatCents(total + back)} out · {formatCents(back)} back</p>}
        </div>
        <div role="radiogroup" aria-label="View" className="flex rounded-lg bg-zinc-100 p-0.5 text-sm dark:bg-zinc-900">
          {(Object.keys(VIEWS) as (keyof typeof VIEWS)[]).map((v) => (
            <button key={v} role="radio" aria-checked={view === v} onClick={() => setView(v)}
              className={`rounded-md px-3 py-1 transition ${view === v ? "bg-white shadow-sm dark:bg-zinc-700" : "text-zinc-500"}`}>
              {VIEWS[v]}
            </button>
          ))}
        </div>
      </div>

      {rows.length === 0 && <p className="py-12 text-center text-zinc-500">Nothing spent this month yet.</p>}
      <ul className="divide-y divide-zinc-100 dark:divide-zinc-900">
        {rows.map((r) => {
          const gotBack = r.spentCents < 0; // more came back than went out
          return (
            <li key={r.categoryId}>
              <Link href={`/transactions?month=${month}&category=${r.categoryId}`}
                className="-mx-2 block rounded-lg px-2 py-3 hover:bg-zinc-50 dark:hover:bg-zinc-900">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-medium">{r.category}</span>
                  <span className="tabular-nums">
                    {view === "split" && r.reimbursedCents > 0 && !gotBack && (
                      <span className="mr-2 text-sm text-emerald-600">−{formatCents(r.reimbursedCents)} back</span>
                    )}
                    {gotBack
                      ? <span className="text-emerald-600">+{formatCents(-r.spentCents)} back</span>
                      : formatCents(r.spentCents)}
                  </span>
                </div>
                {!gotBack && (
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-900">
                    {/* Split view: the whole bar is what went out, the darker part is what you kept paying. */}
                    <div className="h-full rounded-full bg-zinc-300 dark:bg-zinc-700" style={{ width: pct(view === "split" ? r.expenseCents : r.spentCents) }}>
                      <div className="h-full rounded-full bg-zinc-900 transition-all dark:bg-zinc-100"
                        style={{ width: view === "split" ? `${(r.spentCents / r.expenseCents) * 100}%` : "100%" }} />
                    </div>
                  </div>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
