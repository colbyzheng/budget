"use client";
import { useState, useTransition } from "react";
import { formatCents } from "@/lib/money";
import type { Charge, Subscription } from "@/lib/subscriptions";
import { card, cardTitle } from "../dashboard/ui";
import { Hero } from "../hero";
import { Modal } from "../modal";
import { pinSubscription } from "./actions";

const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** Monthly total on top with the year and next due beside it, then every charge in date order (late ones lead).
 *  Remove on hover; Add opens your recent purchases to pick from. */
export function SubscriptionList({ subs, candidates, safe }: { subs: Subscription[]; candidates: Charge[]; safe: { leftCents: number; perDayCents: number } }) {
  const [adding, setAdding] = useState(false);
  const [, start] = useTransition();
  const pin = (d: string, keep: boolean | null) => start(() => pinSubscription(d, keep));
  const monthly = subs.reduce((t, s) => t + s.cents, 0);
  // Upcoming: every charge in date order (late ones first, as they're the oldest dates).
  const upcoming = [...subs].sort((a, b) => a.next.localeCompare(b.next));
  const next = upcoming.find((s) => s.status !== "late");
  return (
    <>
      <div className="mb-8 flex items-center justify-between gap-4">
        <h1 className="text-3xl font-bold tracking-tight">Subscriptions</h1>
        <button type="button" onClick={() => setAdding(true)} className="pressable h-11 shrink-0 rounded-full bg-ink px-5 text-sm font-semibold text-canvas">Add</button>
      </div>
      <Hero label="A month" cents={monthly}
        under={<span className="amount">Safe to spend{" "}
          <span className={`font-medium ${safe.leftCents < 0 ? "text-[var(--danger)]" : "text-ink"}`}>{formatCents(Math.abs(safe.leftCents))} {safe.leftCents < 0 ? "over" : "left"}</span>
          {" · "}<span className="font-medium text-ink">{formatCents(safe.perDayCents)}</span>/day</span>}
        stats={[
        { label: "Active", value: subs.length },
        { label: "Next due", value: next ? day(next.next) : "—" },
        { label: "A year", value: formatCents(monthly * 12) },
      ]} />

      {upcoming.length === 0 ? <p className="mt-16 text-center text-muted">No subscriptions yet.</p> : (
        <section aria-label="Upcoming" className={`${card} mt-10`}>
          <h2 className={cardTitle}>Upcoming</h2>
          <ol className="mt-4 grid auto-cols-[minmax(9rem,13rem)] grid-flow-col gap-3 overflow-x-auto overscroll-x-contain pb-1 [scrollbar-width:thin]">
            {upcoming.map((s) => (
              <li key={s.key} className="group relative min-w-0 border-l-2 pl-3" style={{ borderColor: s.status === "late" ? "var(--danger)" : s.status === "due" ? "var(--ink)" : "var(--line)" }}>
                <p className={`text-sm font-semibold tabular-nums ${s.status === "late" ? "text-[var(--danger)]" : ""}`}>{day(s.next)}</p>
                <p className="mt-0.5 truncate text-sm text-muted first-letter:uppercase">{s.name}</p>
                <p className="amount mt-1 text-lg font-semibold tabular-nums">{formatCents(s.cents)}</p>
                <button type="button" onClick={() => pin(s.name, false)} aria-label={`Remove ${s.name}`}
                  className="tap -ml-2 mt-1 rounded-full px-2 py-1 text-xs font-medium text-muted hover:bg-line/60 hover:text-ink [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:focus:opacity-100">
                  Remove
                </button>
              </li>
            ))}
          </ol>
        </section>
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
