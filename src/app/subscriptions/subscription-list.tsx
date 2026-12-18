"use client";
import { useState, useTransition } from "react";
import { formatCents } from "@/lib/money";
import type { Charge, Subscription } from "@/lib/subscriptions";
import { card, splitCents } from "../dashboard/ui";
import { Modal } from "../modal";
import { pinSubscription } from "./actions";

const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** Monthly total on top, then a tile each, soonest next charge first (overdue ones lead). Remove on hover; Add opens your
 *  recent purchases to pick from. */
export function SubscriptionList({ subs, candidates }: { subs: Subscription[]; candidates: Charge[] }) {
  const [adding, setAdding] = useState(false);
  const [, start] = useTransition();
  const pin = (d: string, keep: boolean | null) => start(() => pinSubscription(d, keep));
  const [dollars, cents] = splitCents(subs.reduce((t, s) => t + s.cents, 0));
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-muted">A month</p>
          <p className="amount text-[clamp(2.75rem,7vw,4rem)] font-bold leading-none tracking-[-0.035em] tabular-nums">
            {dollars}<span className="text-[0.45em] font-semibold text-muted">{cents}</span>
          </p>
        </div>
        <button type="button" onClick={() => setAdding(true)} className="h-10 rounded-full bg-ink px-4 text-sm font-semibold text-canvas">Add</button>
      </div>

      {subs.length === 0 ? <p className="mt-16 text-center text-muted">No subscriptions yet.</p> : (
        <ul className="mt-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {subs.map((s) => (
            <li key={s.key} className={`${card} group flex items-center gap-4 !py-4`}>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium first-letter:uppercase">{s.name}</p>
                <p className="text-sm text-muted">
                  {s.status === "upcoming" ? `Next ${day(s.next)}`
                    : <span className={s.status === "late" ? "font-medium text-[var(--danger)]" : "font-medium text-ink"}>{s.status === "late" ? `Late · due ${day(s.next)}` : `Due ${day(s.next)}`}</span>}
                  {s.pinned ? "" : ` · ${s.count} in a row`}
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-end">
                <span className="amount text-lg font-semibold tabular-nums">{formatCents(s.cents)}</span>
                <button type="button" onClick={() => pin(s.name, false)} aria-label={`Remove ${s.name}`}
                  className="tap -mr-2 rounded-full px-2 py-0.5 text-xs font-medium text-muted hover:bg-line/60 hover:text-ink [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:focus:opacity-100">
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {adding && (
        <Modal onClose={() => setAdding(false)}>
          <h2 className="mb-3 text-lg font-semibold">Add a subscription</h2>
          {candidates.length === 0 ? <p className="text-muted">No purchases yet.</p> : (
            <ul className="max-h-[60vh] divide-y divide-line overflow-y-auto">
              {candidates.map((c) => (
                <li key={c.description + c.date}>
                  <button type="button" onClick={() => { pin(c.description, true); setAdding(false); }}
                    className="flex w-full items-center gap-3 px-1 py-3 text-left text-sm hover:bg-line/40">
                    <span className="min-w-0 flex-1 truncate font-medium">{c.description}</span>
                    <span className="text-xs text-muted">{day(c.date)}</span>
                    <span className="amount w-20 text-right tabular-nums">{formatCents(c.cents)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Modal>
      )}
    </>
  );
}
