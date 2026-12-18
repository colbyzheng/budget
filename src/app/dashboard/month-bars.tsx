"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { categoryColor, categoryRank } from "@/lib/category-color";
import { formatCents, formatWhole } from "@/lib/money";
import type { Spending } from "@/lib/spending";
import { Modal } from "../modal";
import { Icon } from "../ui-icon";
import { card, cardTitle, monthName } from "./ui";

type Props = { month: string; accountId?: string; base?: string; title?: string; months: { month: string; total: number; categories: Spending[] }[] };

/** Every month with spending, side by side and stacked in category colours (Colby picked side-scrolling, Dec 15).
 *  Opens scrolled to the chosen month; pick a bar to open that month. */
export function MonthBars({ month, accountId, base = "/", title = "Month by month", months }: Props) {
  const row = useRef<HTMLDivElement>(null);
  const current = useRef<HTMLAnchorElement>(null);
  // Centre the chosen month sideways only (scrollIntoView would also jump the page down to this card).
  useEffect(() => {
    const r = row.current, c = current.current;
    if (r && c) r.scrollLeft = c.offsetLeft - r.clientWidth / 2 + c.offsetWidth / 2;
  }, [month]);
  // Scaled by what the bars stack (positive categories only), not the net total, so no bar outgrows the chart.
  const top = Math.max(1, ...months.map((m) => m.categories.reduce((t, c) => t + Math.max(c.spentCents, 0), 0)));
  const [full, setFull] = useState(false);

  return (
    <section className={card}>
      <div className="flex items-center justify-between">
        <h2 className={cardTitle}>{title}</h2>
        <button type="button" aria-label="Full view" onClick={() => setFull(true)}
          className="-my-2 flex size-9 items-center justify-center rounded-full text-muted hover:bg-line/60 hover:text-ink">
          <Icon size={16} d="M12 3h5v5M8 17H3v-5M17 3l-6 6M3 17l6-6" />
        </button>
      </div>
      <Modal width="wide" open={full} onClose={() => setFull(false)}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button type="button" aria-label="Close" onClick={() => setFull(false)}
            className="-mr-2 flex size-11 items-center justify-center rounded-full text-muted hover:bg-line/60 hover:text-ink">
            <Icon size={18} d="M5 5l10 10M15 5L5 15" />
          </button>
        </div>
        <MonthTable months={months} />
      </Modal>
      {/* Each month takes an equal share of the width (at least 44px; past that the row scrolls, so 24 months still fit a phone). */}
      <div ref={row} data-no-swipe className="relative -mx-5 mt-5 overflow-x-auto px-5 [scrollbar-width:none] sm:-mx-6 sm:px-6">
        <div className="flex h-56 w-max min-w-full items-end justify-end gap-3">
          {months.map((m) => {
            const here = m.month === month;
            const parts = m.categories
              .filter((c) => c.spentCents > 0) // a category that got more back has no height
              .sort((a, b) => categoryRank(a.name) - categoryRank(b.name));
            const height = parts.reduce((t, c) => t + c.spentCents, 0);
            return (
              <Link key={m.month} ref={here ? current : undefined} href={`${base}?month=${m.month}${accountId ? `&account=${accountId}` : ""}`}
                aria-current={here ? "page" : undefined}
                className="pressable group flex h-full min-w-11 flex-1 flex-col items-center justify-end gap-2 rounded-lg">
                <span className={`amount text-xs tabular-nums ${here ? "font-semibold text-ink" : "text-muted"}`}>
                  {formatWhole(m.total)}
                </span>
                <div className={`slide flex w-full max-w-14 flex-col-reverse overflow-hidden rounded-md ${here ? "" : "opacity-55 group-hover:opacity-100"}`}
                  style={{ height: `${(Math.max(height, 0) / top) * 75}%` }}
                  title={parts.map((c) => `${c.name} ${formatCents(c.spentCents)}`).join("\n")}>
                  {parts.map((c) => (
                    <div key={c.id} className="slide border-t border-surface first:border-t-0"
                      style={{ height: `${(c.spentCents / height) * 100}%`, background: categoryColor(c.name) }} />
                  ))}
                </div>
                <span className={`text-sm ${here ? "font-semibold" : "text-muted"}`}>
                  {monthName(m.month, true)}
                  {m.month.endsWith("-01") && <span className="block text-[10px] leading-none text-muted">{m.month.slice(0, 4)}</span>}
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/** Full view: the numbers behind the bars, category by month, like the old sheet's summary. */
function MonthTable({ months }: { months: Props["months"] }) {
  const names = [...new Set(months.flatMap((m) => m.categories.map((c) => c.name)))].sort((a, b) => categoryRank(a) - categoryRank(b));
  const cell = (cents: number | undefined) => (cents ? formatWhole(cents) : "—");
  const recent = [...months].reverse(); // newest first, as you'd read it
  return (
    <div className="-mx-6 overflow-x-auto px-6">
      <table className="w-full text-sm tabular-nums">
        <thead>
          <tr className="text-muted">
            <th className="sticky left-0 bg-surface py-2 pr-4 text-left font-medium">Category</th>
            {recent.map((m) => <th key={m.month} className="whitespace-nowrap px-3 py-2 text-right font-medium">{monthName(m.month, true)} {m.month.slice(2, 4)}</th>)}
          </tr>
        </thead>
        <tbody>
          {names.map((n) => (
            <tr key={n} className="hover:bg-canvas">
              <th className="sticky left-0 bg-surface py-2 pr-4 text-left font-medium">
                <span className="flex items-center gap-2"><span aria-hidden className="size-2 rounded-full" style={{ background: categoryColor(n) }} />{n}</span>
              </th>
              {recent.map((m) => <td key={m.month} className="amount px-3 py-2 text-right">{cell(m.categories.find((c) => c.name === n)?.spentCents)}</td>)}
            </tr>
          ))}
          <tr className="border-t border-line font-semibold">
            <th className="sticky left-0 bg-surface py-2 pr-4 text-left">Total</th>
            {recent.map((m) => <td key={m.month} className="amount px-3 py-2 text-right">{cell(m.total)}</td>)}
          </tr>
        </tbody>
      </table>
    </div>
  );
}
