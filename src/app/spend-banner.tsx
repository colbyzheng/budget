"use client";
import { useState, useSyncExternalStore } from "react";
import { MONTHLY_WARNING_CENTS, WARNING_LINE } from "@/lib/alerts";
import { formatCents } from "@/lib/money";
import { Icon } from "./ui-icon";

const KEY = "spend-banner-dismissed"; // holds the day it was closed, so it comes back tomorrow
const noop = () => () => {};

/** Top of Home when this month's net spending passes the warning line (Colby, Dec 18). × hides it for the rest of the day. */
export function SpendBanner({ totalCents, today }: { totalCents: number; today: string }) {
  // Server render shows it; the browser then reads localStorage, so a banner closed today stays closed.
  const closedToday = useSyncExternalStore(noop, () => localStorage.getItem(KEY) === today, () => false);
  const [closed, setClosed] = useState(false);
  if (totalCents <= MONTHLY_WARNING_CENTS || (closedToday && !closed)) return null; // closed earlier today: not even a collapse
  const hidden = closed;
  return (
    // Collapses (grid rows 1fr → 0fr) instead of vanishing, so the dashboard slides up rather than jumping.
    <div className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[var(--ease-sheet)] ${hidden ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr]"}`}
      aria-hidden={hidden}>
      <div className="overflow-hidden">
        <div role="status" className="mb-6 flex items-center gap-3 rounded-2xl border border-[var(--danger)]/30 bg-surface py-2 pl-4 pr-2">
          <span aria-hidden className="size-2.5 shrink-0 rounded-full bg-[var(--danger)]" />
          <p className="amount min-w-0 flex-1 text-sm">
            You&apos;ve spent <span className="font-semibold">{formatCents(totalCents)}</span> this month,{" "}
            <span className="font-semibold text-[var(--danger)]">{formatCents(totalCents - MONTHLY_WARNING_CENTS)} over {WARNING_LINE}</span>
          </p>
          <button type="button" aria-label="Hide until tomorrow" tabIndex={hidden ? -1 : 0}
            onClick={() => { localStorage.setItem(KEY, today); setClosed(true); }}
            className="tap flex size-9 shrink-0 items-center justify-center rounded-full text-muted hover:bg-line/60 hover:text-ink">
            <Icon size={16} d="M5 5l10 10M15 5L5 15" />
          </button>
        </div>
      </div>
    </div>
  );
}
