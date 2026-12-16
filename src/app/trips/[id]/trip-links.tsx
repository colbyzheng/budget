"use client";
import { useState, useTransition } from "react";
import { signedAmount } from "@/lib/money";
import type { TxnType } from "@/lib/txn-input";
import { deleteTrip, linkToTrip } from "../actions";

type Row = { id: string; date: string; description: string; type: TxnType; amountCents: number; account: string };
const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** Linked transactions (unlink any), and the ones in the trip's dates that aren't linked yet (tick, then Link). */
export function TripLinks({ tripId, linked, suggested }: { tripId: string; linked: Row[]; suggested: Row[] }) {
  const [picked, setPicked] = useState<Set<string>>(new Set(suggested.map((r) => r.id))); // all ticked: most of them are the trip
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  const run = (ids: string[], to: string | null) => start(async () => {
    const r = await linkToTrip(ids, to);
    setMessage(r?.ok ? "" : r?.message ?? "");
    setPicked(new Set());
  });
  const toggle = (id: string) => setPicked((p) => { const n = new Set(p); if (!n.delete(id)) n.add(id); return n; });

  const row = (r: Row, action: React.ReactNode) => (
    <li key={r.id} className="reveal flex items-center gap-3 border-t border-line/60 px-4 py-3 text-sm first:border-t-0">
      {action}
      <span className="w-14 shrink-0 tabular-nums text-muted">{day(r.date)}</span>
      <span className="min-w-0 flex-1 truncate font-medium">{r.description || r.type}</span>
      <span className="hidden text-muted sm:inline">{r.account}</span>
      <span className={`amount w-24 text-right font-medium tabular-nums ${r.type === "expense" ? "" : "text-back"}`}>{signedAmount(r.type, r.amountCents)}</span>
    </li>
  );

  return (
    <div className="grid gap-6">
      {suggested.length > 0 && (
        <section>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">In these dates, not linked yet</h2>
            <button type="button" disabled={pending || picked.size === 0} onClick={() => run([...picked], tripId)}
              className="pressable h-9 rounded-full bg-ink px-4 text-sm font-medium text-canvas disabled:opacity-40">
              Link {picked.size} to trip
            </button>
          </div>
          <ul className="rounded-2xl border border-dashed border-muted/40 bg-surface/60">
            {suggested.map((r) => row(r,
              <input type="checkbox" aria-label={`Link ${r.description || r.type}`} checked={picked.has(r.id)} onChange={() => toggle(r.id)}
                className="size-4 accent-[var(--ink)]" />))}
          </ul>
        </section>
      )}
      <section>
        <h2 className="mb-2 font-semibold">On this trip</h2>
        {linked.length === 0 ? <p className="rounded-2xl border border-line bg-surface p-6 text-center text-sm text-muted">Nothing linked yet. Link what you spent above, or pick this trip when you add a purchase.</p> : (
          <ul className="rounded-2xl border border-line bg-surface">
            {linked.map((r) => row(r,
              <button type="button" aria-label={`Unlink ${r.description || r.type}`} disabled={pending} onClick={() => run([r.id], null)}
                className="flex size-6 shrink-0 items-center justify-center rounded-full text-muted hover:bg-line/60 hover:text-ink" title="Unlink">−</button>))}
          </ul>
        )}
        {message && <p role="status" className="mt-2 text-sm text-[var(--danger)]">{message}</p>}
      </section>
      <button type="button" onClick={() => confirm("Delete this trip? Its transactions stay, just unlinked.") && start(() => deleteTrip(tripId))}
        className="justify-self-start rounded-full px-3 py-2 text-sm text-muted hover:bg-[var(--danger)]/10 hover:text-[var(--danger)]">Delete trip</button>
    </div>
  );
}
