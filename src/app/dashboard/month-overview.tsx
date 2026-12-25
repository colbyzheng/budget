"use client";
import Link from "next/link";
import { FORWARD } from "../nav";
import { useState } from "react";
import { categoryColor, categoryInk } from "@/lib/category-color";
import { formatCents } from "@/lib/money";
import { budgetUse } from "@/lib/budgets";
import { categoryHref } from "@/lib/filters";
import type { Spending } from "@/lib/spending";
import { useTween } from "../use-tween";
import { BudgetBar } from "./budget-bar";
import { card, monthName, ordinal, splitCents } from "./ui";

type Props = {
  month: string;
  categories: Spending[];
  /** Last month, for the pace mark: its total by the same day (this month only) and its full total. */
  last: { month: string; byToday: number | null; total: number };
  today: number | null; // day of the month when `month` is the current one
  accountId?: string; // the account chip that's on, carried into category links
  limits?: Record<string, number>; // category id → this month's budget, cents (left out while an account chip narrows the view)
  rows: number; // the longest list of any month: the list keeps that much room, so switching never changes the card's height
};

/** An amount that counts to its new value when the month or account changes. */
function Money({ cents }: { cents: number }) {
  return <>{formatCents(useTween(cents))}</>;
}
/** The month as one number and one strip (the dashboard's central idea, Dec 15). Every other view is a lens on this.
 *  Spending is always net of what friends paid back (YNAB / Copilot / Monarch; no app shows a gross switch, Dec 18).
 *  Green "+" means money coming in and nothing else. */
export function MonthOverview({ month, categories, last, today, accountId, limits = {}, rows }: Props) {
  const [focus, setFocus] = useState<string | null>(null); // category under the pointer: lights up its strip segment

  const amount = (c: Spending) => c.spentCents;
  const total = categories.reduce((t, c) => t + amount(c), 0);
  const charged = categories.reduce((t, c) => t + c.expenseCents, 0);
  const back = categories.reduce((t, c) => t + c.reimbursedCents, 0);
  const shown = categories.filter((c) => amount(c) > 0).sort((a, b) => amount(b) - amount(a)); // biggest first
  const gotBack = categories.filter((c) => amount(c) <= 0 && c.reimbursedCents > 0);
  const listedCount = shown.length + gotBack.length;

  const mark = today ? last.byToday : last.total;
  // The strip lays out only the positive categories, so its scale is their sum, not the net total: an account where a
  // category got more back than it cost (Venmo) has a net below that sum, and the strip ran past the card (Dec 18).
  const scale = Math.max(shown.reduce((t, c) => t + amount(c), 0), last.total, 1);
  const longest = Math.max(1, ...shown.map(amount));
  const [dollars, cents] = splitCents(Math.abs(useTween(total))); // below $0 means more came back than went out
  const lastName = monthName(last.month);
  const diff = mark == null ? null : total - mark;

  return (
    // A card like every other widget, so the backdrop picture never sits behind the numbers as you scroll.
    <section className={card}>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          {/* Apple Card style: a quiet label above the number, one plain sentence below it. */}
          <p className="mb-1 text-sm font-medium text-muted">Spending</p>
          <p className={`amount text-[clamp(3rem,9vw,4.5rem)] font-bold leading-none tracking-[-0.035em] ${total < 0 ? "text-back" : ""}`}>
            {total < 0 ? "+" : ""}{dollars}<span className="text-[0.45em] font-semibold tracking-normal text-muted">{cents}</span>
          </p>
          {/* Both lines keep their height when empty, so a month without paybacks doesn't pull the strip up. */}
          <p className="amount mt-2 min-h-5 text-sm tabular-nums text-muted">
            {back > 0 && <><Money cents={charged} /> charged · <span className="font-medium text-back">+<Money cents={back} /></span> from friends</>}
          </p>
          <p className="mt-3 min-h-6 text-muted">
            {diff != null && (diff === 0 ? <>The same as {lastName}{today ? " so far" : ""}.</> : (
                <>
                  <span className={`amount font-medium ${diff > 0 ? "text-ink" : "text-back"}`}><Money cents={Math.abs(diff)} /> {diff > 0 ? "more" : "less"}</span>
                  {today ? ` than this point in ${lastName}.` : ` than all of ${lastName}.`}
                </>
              ))}
          </p>
        </div>
      </div>

      {/* The strip: this month's spending in category colours, on a track as long as last month's total. */}
      <div className="relative mt-8 [container-type:inline-size]">
        {/* Not overflow-hidden, so the segment you point at can grow out of the strip; the ends are rounded instead.
            Segments sit at `translate` offsets (in container widths, cqw) rather than in a flex row, so when a switch
            changes their sizes they glide sideways without counting as a layout jump. */}
        <div className="relative h-8 w-full overflow-x-clip rounded-[10px] bg-line/70 [overflow-clip-margin:0.5rem]" role="img"
          aria-label={shown.map((c) => `${c.name} ${formatCents(amount(c))}`).join(", ")}>
          {shown.map((c, i) => {
            const share = amount(c) / scale;
            const start = shown.slice(0, i).reduce((t, x) => t + amount(x), 0) / scale;
            return (
              <div key={c.id} onPointerEnter={() => setFocus(c.id)} onPointerLeave={() => setFocus(null)}
                className={`glide grow-in absolute left-0 top-1/2 flex min-w-0 translate-x-[calc(var(--start)*100cqw)] -translate-y-1/2 items-center overflow-hidden border-r-2 border-surface px-2 first:rounded-l-[10px] last:rounded-r-[10px] last:border-r-0 ${
                  focus === c.id ? "z-10 h-11 rounded-md shadow-lg" : "h-8"}`}
                style={{
                  "--start": start,
                  width: `${share * 100}%`,
                  opacity: focus && focus !== c.id ? 0.25 : 1,
                  color: categoryInk(c.name),
                  background: categoryColor(c.name),
                } as React.CSSProperties}>
                {/* The name shows when the segment is wide enough to hold it; the list below names the rest. */}
                {share > 0.11 && <span className="truncate text-xs font-semibold">{c.name}</span>}
              </div>
            );
          })}
        </div>
        {mark != null && mark > 0 && (
          <div className="glide absolute -top-1.5 left-0 h-11 w-0.5 translate-x-[calc(var(--at)*100cqw-1px)] rounded-full bg-ink" style={{ "--at": Math.min(mark / scale, 1) } as React.CSSProperties}>
            {/* Shifted left by the mark's share of its own width: under the mark, yet never past either end of the strip
                (a fixed left/right flip ran off a phone's card mid-way along). */}
            <span className="amount absolute left-0 top-12 translate-x-[calc(var(--at)*-100%)] whitespace-nowrap text-xs text-muted transition-[translate] duration-[450ms] ease-[var(--ease-sheet)]">
              {lastName} {today ? `by the ${ordinal(today)}` : "total"}: {formatCents(mark)}
            </span>
          </div>
        )}
      </div>

      {/* Every row is 4.5rem (4rem on a phone) and the list keeps room for `rows` of them (one column on a phone, two from sm), so the card
          never changes height. Rows are placed with `translate`: when a switch re-sorts them they glide to their new
          places, and moving by transform never counts as a layout jump. A new row fades in. */}
      <ul className="relative mt-12 h-[calc(var(--rows)*4rem)] sm:h-[calc(var(--rows2)*4.5rem)]"
        style={{ "--rows": Math.max(rows, listedCount), "--rows2": Math.ceil(Math.max(rows, listedCount) / 2) } as React.CSSProperties}>
        {categories.length === 0 && (
          <li className="pt-4 text-center text-muted">Nothing spent in {monthName(month)}. Press + to add a purchase.</li>
        )}
        {[...shown, ...gotBack].map((c, i) => {
          const color = categoryColor(c.name);
          const positive = amount(c) > 0;
          const limit = limits[c.id];
          return (
            <li key={c.id} onPointerEnter={() => setFocus(c.id)} onPointerLeave={() => setFocus(null)}
              style={{ "--i": i, "--col": i % 2, "--row2": Math.floor(i / 2) } as React.CSSProperties}
              className="absolute left-0 top-0 w-full translate-y-[calc(var(--i)*4rem)] transition-[translate,opacity] duration-[450ms] ease-[var(--ease-sheet)] starting:opacity-0 sm:w-[calc(50%-1.25rem)] sm:translate-x-[calc(var(--col)*(100%+2.5rem))] sm:translate-y-[calc(var(--row2)*4.5rem)]">
              <Link href={categoryHref(c.id, month, accountId)} transitionTypes={FORWARD}
                onFocus={() => setFocus(c.id)} onBlur={() => setFocus(null)}
                className={`group pressable -mx-3 block h-16 rounded-xl px-3 py-2 sm:h-[4.5rem] sm:py-3 transition-colors hover:bg-surface ${focus === c.id ? "bg-surface" : ""}`}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="flex items-center gap-2.5 font-medium">
                    <span aria-hidden className="size-2.5 rounded-full" style={{ background: color }} />
                    {c.name}
                  </span>
                  <span className="amount flex items-baseline gap-2 tabular-nums">
                    {positive && c.reimbursedCents > 0 && <span className="text-xs text-back">+<Money cents={c.reimbursedCents} /></span>}
                    {positive ? <span className={limit != null && amount(c) > limit ? "text-[var(--danger)]" : ""}><Money cents={amount(c)} /></span> : <span className="text-back">+<Money cents={-c.spentCents} /></span>}
                    {positive && limit != null && <span className="text-muted">/ {formatCents(limit)}</span>}
                  </span>
                </div>
                {/* With a budget the bar fills against the limit; without, against the biggest category. */}
                {positive && limit != null && <BudgetBar name={c.name} thick={focus === c.id} {...budgetUse(limit, amount(c))} />}
                {/* The bar sits in a fixed 16px slot and thickens inside it, so pointing at a row never pushes the rows below. */}
                {positive && limit == null && (
                  <div className="mt-2 flex h-4 items-center gap-3">
                    <div className={`flex-1 overflow-hidden rounded-full bg-line/70 transition-[height] duration-200 ease-out ${focus === c.id ? "h-3" : "h-1.5"}`}>
                      <div className="slide grow-in h-full rounded-full"
                        style={{ width: `${Math.min(amount(c) / longest, 1) * 100}%`, background: color }} />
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
