"use client";
import { useEffect, useOptimistic, useState, useTransition } from "react";
import { formatCents } from "@/lib/money";
import { card } from "../dashboard/ui";
import { floatingBar } from "../transactions/ui";
import { settle } from "./actions";

type Item = { id: string; date: string; description: string; owed: number; back: number; left: number };
const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** One card per person: what they still owe, each expense with a bar of how much came back, and Mark settled. */
export function OwedList({ people }: { people: { name: string; left: number; items: Item[] }[] }) {
  const [hidden, hide] = useOptimistic(new Set<string>(), (s, id: string) => new Set([...s, id]));
  const [undo, setUndo] = useState<Item | null>(null);
  const [, start] = useTransition();
  useEffect(() => { // the Undo bar leaves by itself after 8 seconds, like the table's
    if (!undo) return;
    const t = setTimeout(() => setUndo(null), 8000);
    return () => clearTimeout(t);
  }, [undo]);
  const mark = (it: Item) => start(async () => { hide(it.id); if (await settle(it.id, true)) setUndo(it); });
  return (
    <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 xl:grid-cols-3">
      {people.map((p) => {
        const items = p.items.filter((i) => !hidden.has(i.id));
        if (!items.length) return null;
        return (
          <section key={p.name} className={`${card} reveal`}>
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="truncate text-lg font-semibold">{p.name}</h2>
              <span className="amount text-lg font-semibold tabular-nums">{formatCents(items.reduce((t, i) => t + i.left, 0))}</span>
            </div>
            <ul className="mt-3 divide-y divide-line">
              {items.map((i) => (
                <li key={i.id} className="group flex items-center gap-3 py-3 text-sm">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate font-medium">{i.description || "Expense"}</span>
                      <span className="amount shrink-0 tabular-nums">{formatCents(i.left)}</span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-2 text-xs text-muted">
                      <span className="w-12 shrink-0">{day(i.date)}</span>
                      {/* How much of what they owe has come back. */}
                      <span className="h-1 flex-1 overflow-hidden rounded-full bg-line"><span className="block h-full rounded-full bg-[var(--back)]" style={{ width: `${(i.back / i.owed) * 100}%` }} /></span>
                      <span className="amount shrink-0 tabular-nums">{i.back ? `${formatCents(i.back)} of ${formatCents(i.owed)} back` : `of ${formatCents(i.owed)}`}</span>
                    </div>
                  </div>
                  <button type="button" onClick={() => mark(i)}
                    className="tap shrink-0 rounded-full px-3 py-1.5 text-xs font-medium text-muted hover:bg-line/60 hover:text-ink [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:focus:opacity-100">
                    Mark settled
                  </button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {undo && (
        <div className="dock fixed inset-x-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-10 flex justify-center sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2">
          <div role="status" className={`${floatingBar} gap-3 bg-ink text-canvas`}>
            Settled &ldquo;{undo.description || "Expense"}&rdquo;
            <button type="button" onClick={() => { const u = undo; setUndo(null); start(async () => { await settle(u.id, false); }); }}
              className="rounded-full px-2 py-1 font-semibold hover:bg-canvas/15">Undo</button>
          </div>
        </div>
      )}
    </div>
  );
}
