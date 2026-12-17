"use client";
import Link from "next/link";
import { useState } from "react";
import { categoryColor, categoryInk } from "@/lib/category-color";
import { formatCents } from "@/lib/money";
import type { Spending } from "@/lib/spending";
import { card, monthName, ordinal, splitCents } from "./ui";

type Props = {
  month: string;
  categories: Spending[];
  /** Last month, for the pace mark: its total by the same day (this month only) and its full total. */
  last: { month: string; byToday: number | null; total: number };
  today: number | null; // day of the month when `month` is the current one
  accountId?: string; // the account chip that's on, carried into category links
};
const VIEWS = { net: "Net", gross: "Gross" } as const;
type View = keyof typeof VIEWS;

// Hatched = the part of a category that came back (Gross view). Same hue, so it reads as "part of Food".
const hatch = (color: string) =>
  `repeating-linear-gradient(135deg, ${color} 0 3px, color-mix(in srgb, ${color} 25%, transparent) 3px 6px)`;

/** The month as one number and one strip (the dashboard's central idea, Dec 15). Every other view is a lens on this. */
export function MonthOverview({ month, categories, last, today, accountId }: Props) {
  const [view, setView] = useState<View>("net");
  const [focus, setFocus] = useState<string | null>(null); // category under the pointer: lights up its strip segment

  const gross = view === "gross";
  const amount = (c: Spending) => (gross ? c.expenseCents : c.spentCents);
  const total = categories.reduce((t, c) => t + amount(c), 0);
  const back = categories.reduce((t, c) => t + c.reimbursedCents, 0);
  const shown = categories.filter((c) => amount(c) > 0).sort((a, b) => amount(b) - amount(a)); // biggest first in either view
  const gotBack = categories.filter((c) => amount(c) <= 0 && c.reimbursedCents > 0);

  // The pace mark only compares like with like: last month's net, so only in the Net view.
  const mark = gross ? null : today ? last.byToday : last.total;
  const scale = Math.max(total, gross ? 0 : last.total, 1);
  const longest = Math.max(1, ...shown.map(amount));
  const [dollars, cents] = splitCents(Math.abs(total)); // below $0 means more came back than went out
  const lastName = monthName(last.month);
  const diff = mark == null ? null : total - mark;

  return (
    // A card like every other widget, so the backdrop picture never sits behind the numbers as you scroll.
    <section className={card}>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          {/* Apple Card style: a quiet label above the number, one plain sentence below it. */}
          <p className="mb-1 text-sm font-medium text-muted">
            {gross ? "Went out" : total < 0 ? "Came back" : "Total spending"}
          </p>
          <p className="amount text-[clamp(3rem,9vw,4.5rem)] font-bold leading-none tracking-[-0.035em]">
            {dollars}<span className="text-[0.45em] font-semibold tracking-normal text-muted">{cents}</span>
          </p>
          <p className="mt-3 text-muted">
            {gross
              ? back > 0 && <><span className="amount font-medium text-back">{formatCents(back)}</span> came back, so you spent <span className="amount font-medium text-ink">{formatCents(total - back)}</span>.</>
              : diff != null && (diff === 0 ? <>The same as {lastName}{today ? " so far" : ""}.</> : (
                <>
                  <span className={`amount font-medium ${diff > 0 ? "text-ink" : "text-back"}`}>{formatCents(Math.abs(diff))} {diff > 0 ? "more" : "less"}</span>
                  {today ? ` than this point in ${lastName}.` : ` than all of ${lastName}.`}
                </>
              ))}
          </p>
        </div>
        <div role="radiogroup" aria-label="How to count money that came back"
          className="relative grid grid-cols-2 rounded-full bg-line/70 p-1 text-sm font-medium">
          <span aria-hidden className="absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-surface shadow-sm transition-transform duration-200 ease-out"
            style={{ transform: gross ? "translateX(100%)" : "none" }} />
          {(Object.keys(VIEWS) as View[]).map((v) => (
            <button key={v} role="radio" aria-checked={view === v} onClick={() => setView(v)}
              title={v === "net" ? "Money that came back is taken off" : "Everything that went out; what came back is hatched"}
              className={`relative min-h-9 rounded-full px-5 ${view === v ? "text-ink" : "text-muted hover:text-ink"}`}>
              {VIEWS[v]}
            </button>
          ))}
        </div>
      </div>

      {/* The strip: this month's spending in category colours, on a track as long as last month's total. */}
      <div className="relative mt-8">
        {/* Not overflow-hidden, so the segment you point at can grow out of the strip; the ends are rounded instead. */}
        <div className="flex h-8 w-full rounded-[10px] bg-line/70" role="img"
          aria-label={shown.map((c) => `${c.name} ${formatCents(amount(c))}`).join(", ")}>
          {shown.map((c) => {
            const share = amount(c) / scale;
            return (
              <div key={c.id} onPointerEnter={() => setFocus(c.id)} onPointerLeave={() => setFocus(null)}
                className={`relative flex h-full min-w-0 items-center overflow-hidden border-r-2 border-surface px-2 transition-[opacity,transform,box-shadow] duration-200 ease-out first:rounded-l-[10px] last:rounded-r-[10px] last:border-r-0 ${
                  focus === c.id ? "z-10 scale-x-[1.04] scale-y-[1.35] rounded-md shadow-lg" : ""}`}
                style={{
                  width: `${share * 100}%`,
                  opacity: focus && focus !== c.id ? 0.25 : 1,
                  color: categoryInk(c.name),
                  background: gross && c.reimbursedCents > 0
                    ? `linear-gradient(90deg, ${categoryColor(c.name)} ${(c.spentCents / c.expenseCents) * 100}%, transparent 0), ${hatch(categoryColor(c.name))}`
                    : categoryColor(c.name),
                }}>
                {/* The name shows when the segment is wide enough to hold it; the list below names the rest. */}
                {share > 0.11 && <span className="truncate text-xs font-semibold">{c.name}</span>}
              </div>
            );
          })}
        </div>
        {mark != null && mark > 0 && (
          <div className="absolute -top-1.5 h-11 w-0.5 rounded-full bg-ink" style={{ left: `calc(${(mark / scale) * 100}% - 1px)` }}>
            <span className={`amount absolute top-12 whitespace-nowrap text-xs text-muted ${mark / scale > 0.7 ? "right-0" : "left-0"}`}>
              {lastName} {today ? `by the ${ordinal(today)}` : "total"}: {formatCents(mark)}
            </span>
          </div>
        )}
      </div>

      {categories.length === 0 && (
        <p className="mt-16 text-center text-muted">Nothing spent in {monthName(month)}. Press + to add a purchase.</p>
      )}
      <ul className="mt-12 grid gap-x-10 sm:grid-cols-2">
        {[...shown, ...gotBack].map((c) => {
          const color = categoryColor(c.name);
          const positive = amount(c) > 0;
          return (
            <li key={c.id} onPointerEnter={() => setFocus(c.id)} onPointerLeave={() => setFocus(null)}>
              <Link href={`/categories/${c.id}?month=${month}${accountId ? `&account=${accountId}` : ""}`}
                onFocus={() => setFocus(c.id)} onBlur={() => setFocus(null)}
                className={`group pressable -mx-3 block rounded-xl px-3 py-3 transition-colors hover:bg-surface ${focus === c.id ? "bg-surface" : ""}`}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="flex items-center gap-2.5 font-medium">
                    <span aria-hidden className="size-2.5 rounded-full" style={{ background: color }} />
                    {c.name}
                  </span>
                  <span className="amount tabular-nums">
                    {positive ? formatCents(amount(c)) : <span className="text-back">+{formatCents(-c.spentCents)} back</span>}
                  </span>
                </div>
                {positive && (
                  <div className="mt-2 flex items-center gap-3">
                    <div className={`flex-1 overflow-hidden rounded-full bg-line/70 transition-[height] duration-200 ease-out ${focus === c.id ? "h-3" : "h-1.5"}`}>
                      <div className="h-full rounded-full transition-[width] duration-300 ease-out"
                        style={{
                          width: `${(amount(c) / longest) * 100}%`,
                          background: gross && c.reimbursedCents > 0
                            ? `linear-gradient(90deg, ${color} ${(c.spentCents / c.expenseCents) * 100}%, transparent 0), ${hatch(color)}`
                            : color,
                        }} />
                    </div>
                    {gross && c.reimbursedCents > 0 && (
                      <span className="text-xs text-back amount tabular-nums">−{formatCents(c.reimbursedCents)}</span>
                    )}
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
