"use client";
import { useState } from "react";
import { categoryColor } from "@/lib/category-color";
import { formatWhole } from "@/lib/money";
import type { Spending } from "@/lib/spending";
import { useTween } from "../use-tween";
import { card, cardTitle } from "./ui";

const R = 42, C = 2 * Math.PI * R; // ring radius and length, in a 100×100 box

/** Share of the month by category as a ring. Point at a slice or a name and the middle reads it out. */
export function Donut({ categories, rows }: { categories: Spending[]; rows: number }) {
  const [focus, setFocus] = useState<string | null>(null);
  const shown = categories.filter((c) => c.spentCents > 0).sort((a, b) => b.spentCents - a.spentCents);
  const total = shown.reduce((t, c) => t + c.spentCents, 0);
  const hit = shown.find((c) => c.id === focus);
  const middle = useTween(hit ? hit.spentCents : total);
  // Where each slice starts along the ring: the lengths of the slices before it.
  const lens = shown.map((c) => (c.spentCents / total) * C);
  const starts = lens.map((_, i) => lens.slice(0, i).reduce((a, b) => a + b, 0));
  return (
    <section className={card}>
      <h2 className={cardTitle}>Share by category</h2>
      <div className="mt-4 flex flex-wrap items-center gap-5">
        <div className="relative size-32 shrink-0 sm:size-36">
          <svg viewBox="0 0 100 100" className="size-full -rotate-90" role="img"
            aria-label={shown.map((c) => `${c.name} ${Math.round((c.spentCents / total) * 100)}%`).join(", ")}>
            <circle cx="50" cy="50" r={R} fill="none" stroke="var(--line)" strokeWidth="12" />
            {shown.map((c, i) => (
                <circle key={c.id} cx="50" cy="50" r={R} fill="none" stroke={categoryColor(c.name)}
                  strokeWidth={focus === c.id ? 15 : 12} strokeDasharray={`${Math.max(0, lens[i] - 1)} ${C}`} strokeDashoffset={-starts[i]}
                  className="transition-[stroke-width,opacity,stroke-dasharray,stroke-dashoffset] duration-300" opacity={focus && focus !== c.id ? 0.3 : 1}
                  onPointerEnter={() => setFocus(c.id)} onPointerLeave={() => setFocus(null)} />
            ))}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-xs text-muted">{hit ? hit.name : "Spent"}</span>
            <span className="amount text-lg font-bold tabular-nums">{formatWhole(middle)}</span>
            {hit && <span className="text-xs text-muted">{Math.round((hit.spentCents / total) * 100)}%</span>}
          </div>
        </div>
        {/* Keeps room for the longest month's list, so switching never changes the card's height. */}
        <ul className="min-h-[calc(var(--rows)*1.75rem)] min-w-32 flex-1 space-y-1 text-sm" style={{ "--rows": rows } as React.CSSProperties}>
          {shown.map((c) => (
            <li key={c.id} onPointerEnter={() => setFocus(c.id)} onPointerLeave={() => setFocus(null)}
              className={`flex items-center justify-between gap-2 rounded-md px-1.5 py-0.5 ${focus === c.id ? "bg-line/60" : ""}`}>
              <span className="flex items-center gap-2"><span aria-hidden className="size-2 rounded-full" style={{ background: categoryColor(c.name) }} />{c.name}</span>
              <span className="tabular-nums text-muted">{Math.round((c.spentCents / total) * 100)}%</span>
            </li>
          ))}
        </ul>
      </div>
      {shown.length === 0 && <p className="mt-2 text-sm text-muted">Nothing spent yet.</p>}
    </section>
  );
}
