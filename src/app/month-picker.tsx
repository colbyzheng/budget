"use client";
import { useEffect, useOptimistic, useState } from "react";
import { formatWhole } from "@/lib/money";
import { addMonths } from "@/lib/spending";
import { SwitchLink, useSwitch } from "./dashboard/switcher";
import { Icon } from "./ui-icon";

type Props = {
  month: string;
  first: string; // earliest month you can go to (history starts April 2026)
  last: string; // this month; nothing after it
  totals: Record<string, number>; // spent per month, for the year grid
  accountId?: string;
  base?: string; // the page it's on: "/" or a category page
  params?: string; // other filters to keep when the month changes (Transactions)
};
const name = (m: string, opts: Intl.DateTimeFormatOptions) =>
  new Date(`${m}-15T12:00:00Z`).toLocaleDateString("en-US", { ...opts, timeZone: "UTC" });

/** ‹ November 2026 › (Colby, Dec 16, replacing the dropdown). Arrows, ←/→ keys, or a sideways swipe step a month;
 *  the title opens a year of months with each one's total (Apple Calendar's year view). Kept in ?month= for bookmarks. */
export function MonthPicker({ month, first, last, totals, accountId, base = "/", params }: Props) {
  const switchTo = useSwitch(); // on Home: keeps the old month on screen (dimmed) until the new one is ready
  const [shown, setShown] = useOptimistic(month); // the title flips to the new month at once
  const href = (m: string) => `${base}?month=${m}${accountId ? `&account=${accountId}` : ""}${params ? `&${params}` : ""}`;
  const prev = shown > first ? addMonths(shown, -1) : null; // from the shown month, so quick presses keep stepping
  const next = shown < last ? addMonths(shown, 1) : null;
  const [year, setYear] = useState(Number(month.slice(0, 4))); // the grid's year; resets with the month (keyed)

  useEffect(() => {
    const go = (m: string | null) => m && switchTo(href(m), () => setShown(m));
    const typing = (t: EventTarget | null) => t instanceof HTMLElement && t.closest("input, select, textarea, dialog[open], [popover]:popover-open");
    const key = (e: KeyboardEvent) => {
      if (typing(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "ArrowLeft") go(prev);
      if (e.key === "ArrowRight") go(next);
    };
    // Swipe left/right anywhere on the page, except on things that scroll or drag sideways themselves.
    let start: { x: number; y: number } | null = null;
    const down = (e: TouchEvent) => {
      const t = e.touches[0];
      start = (e.target as HTMLElement).closest("[data-no-swipe], dialog") ? null : { x: t.clientX, y: t.clientY };
    };
    const up = (e: TouchEvent) => {
      const t = e.changedTouches[0];
      if (!start) return;
      const dx = t.clientX - start.x, dy = t.clientY - start.y;
      start = null;
      if (Math.abs(dx) > 70 && Math.abs(dy) < 40) go(dx > 0 ? prev : next); // swipe right = earlier, like turning back a page
    };
    addEventListener("keydown", key);
    addEventListener("touchstart", down, { passive: true });
    addEventListener("touchend", up);
    return () => { removeEventListener("keydown", key); removeEventListener("touchstart", down); removeEventListener("touchend", up); };
  });

  const arrow = (m: string | null, label: string, d: string) =>
    m ? (
      <SwitchLink href={href(m)} onSwitch={() => setShown(m)} aria-label={label} aria-keyshortcuts={label.startsWith("Prev") ? "ArrowLeft" : "ArrowRight"}
        className="pressable flex size-10 items-center justify-center rounded-full text-muted hover:bg-surface hover:text-ink">
        <Icon size={18} d={d} />
      </SwitchLink>
    ) : <span aria-hidden className="size-10 opacity-30 flex items-center justify-center text-muted"><Icon size={18} d={d} /></span>;

  const months = Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, "0")}`);
  return (
    <div className="-ml-2 flex items-center">
      {arrow(prev, "Previous month", "M12.5 5l-5 5 5 5")}
      <button type="button" popoverTarget="month-grid"
        className="month-anchor pressable rounded-lg px-2 py-1 text-2xl font-bold tracking-tight hover:bg-surface">
        {name(shown, { month: "long", year: "numeric" })}
      </button>
      {arrow(next, "Next month", "M7.5 5l5 5-5 5")}

      <div id="month-grid" popover="auto"
        className="menu-popover for-month w-72 rounded-2xl border border-line bg-surface p-3 text-ink shadow-[0_12px_32px_rgb(0_0_0/0.14)]">
        <div className="mb-2 flex items-center justify-between">
          <button type="button" aria-label="Previous year" disabled={`${year}-12` < first} onClick={() => setYear(year - 1)}
            className="tap flex size-8 items-center justify-center rounded-full text-muted hover:bg-line/60 disabled:opacity-30"><Icon size={16} d="M12.5 5l-5 5 5 5" /></button>
          <span className="font-semibold">{year}</span>
          <button type="button" aria-label="Next year" disabled={`${year + 1}-01` > last} onClick={() => setYear(year + 1)}
            className="tap flex size-8 items-center justify-center rounded-full text-muted hover:bg-line/60 disabled:opacity-30"><Icon size={16} d="M7.5 5l5 5-5 5" /></button>
        </div>
        <div className="grid grid-cols-3 gap-1">
          {months.map((m) => {
            const out = m < first || m > last;
            const here = m === month;
            const cls = `flex flex-col items-center rounded-xl py-2 text-sm ${here ? "bg-ink text-canvas" : out ? "text-muted/40" : "hover:bg-line/60"}`;
            const body = (
              <>
                <span className="font-medium">{name(m, { month: "short" })}</span>
                <span className={`amount text-xs tabular-nums ${here ? "text-canvas/70" : "text-muted"}`}>
                  {out ? "–" : formatWhole(totals[m] ?? 0)}
                </span>
              </>
            );
            return out ? <span key={m} className={cls}>{body}</span> : (
              <SwitchLink key={m} href={href(m)} onSwitch={() => setShown(m)} aria-current={here ? "date" : undefined} className={`pressable ${cls}`}
                onClick={() => document.getElementById("month-grid")?.hidePopover()}>{body}</SwitchLink>
            );
          })}
        </div>
      </div>
    </div>
  );
}
