"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { categoryColor, categoryRank } from "@/lib/category-color";
import { formatCents } from "@/lib/money";
import type { Spending } from "@/lib/spending";
import { card, cardTitle, monthName } from "./ui";

type Props = { month: string; months: { month: string; total: number; categories: Spending[] }[] };

/** Every month with spending, side by side and stacked in category colours (Colby picked side-scrolling, Dec 15).
 *  Opens scrolled to the chosen month; pick a bar to open that month. */
export function MonthBars({ month, months }: Props) {
  const row = useRef<HTMLDivElement>(null);
  const current = useRef<HTMLAnchorElement>(null);
  // Centre the chosen month sideways only (scrollIntoView would also jump the page down to this card).
  useEffect(() => {
    const r = row.current, c = current.current;
    if (r && c) r.scrollLeft = c.offsetLeft - r.clientWidth / 2 + c.offsetWidth / 2;
  }, [month]);
  const top = Math.max(1, ...months.map((m) => m.total));

  return (
    <section className={card}>
      <h2 className={cardTitle}>Month by month</h2>
      {/* Bars keep a fixed width and the row scrolls, so 3 months or 24 read the same on a phone. */}
      <div ref={row} className="relative -mx-5 mt-5 overflow-x-auto px-5 [scrollbar-width:none] sm:-mx-6 sm:px-6">
        <div className="flex h-56 w-max min-w-full items-end justify-end gap-3">
          {months.map((m) => {
            const here = m.month === month;
            const parts = m.categories
              .filter((c) => c.spentCents > 0) // a category that got more back has no height
              .sort((a, b) => categoryRank(a.name) - categoryRank(b.name));
            const height = parts.reduce((t, c) => t + c.spentCents, 0);
            return (
              <Link key={m.month} ref={here ? current : undefined} href={`/?month=${m.month}`}
                aria-current={here ? "page" : undefined}
                className="pressable group flex h-full w-11 shrink-0 flex-col items-center justify-end gap-2 rounded-lg">
                <span className={`amount text-xs tabular-nums ${here ? "font-semibold text-ink" : "text-muted"}`}>
                  {formatCents(m.total).replace(/\.\d\d$/, "")}
                </span>
                <div className={`flex w-full flex-col-reverse overflow-hidden rounded-md transition-opacity ${here ? "" : "opacity-55 group-hover:opacity-100"}`}
                  style={{ height: `${(Math.max(height, 0) / top) * 75}%` }}
                  title={parts.map((c) => `${c.name} ${formatCents(c.spentCents)}`).join("\n")}>
                  {parts.map((c) => (
                    <div key={c.id} className="border-t border-surface first:border-t-0"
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
