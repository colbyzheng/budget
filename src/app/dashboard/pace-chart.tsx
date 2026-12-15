"use client";
import { useState } from "react";
import { formatCents } from "@/lib/money";
import { card, cardTitle, monthName } from "./ui";

type Props = { month: string; lastMonth: string; days: number[]; lastDays: number[]; today: number | null };
const W = 600, H = 180, PAD = 6;

/** Running spending through the month, against last month's (faint). Hover or tap a day to read both. */
export function PaceChart({ month, lastMonth, days, lastDays, today }: Props) {
  const shownDays = today ? days.slice(0, today) : days; // the future hasn't happened yet
  const [day, setDay] = useState<number | null>(null); // 0-based day being read
  const span = Math.max(days.length, lastDays.length);
  const top = Math.max(1, ...shownDays, ...lastDays);
  const x = (i: number) => PAD + (i / (span - 1)) * (W - 2 * PAD);
  const y = (c: number) => H - PAD - (Math.max(0, c) / top) * (H - 2 * PAD);
  const path = (vals: number[]) => vals.map((c, i) => `${i ? "L" : "M"}${x(i)},${y(c)}`).join("");
  const read = day ?? shownDays.length - 1;
  const name = monthName(month, true), lastName = monthName(lastMonth, true);

  const pick = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const i = Math.round(((e.clientX - r.left) / r.width) * (span - 1));
    setDay(Math.min(Math.max(i, 0), shownDays.length - 1));
  };

  return (
    <section className={card}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className={cardTitle}>Pace</h2>
        {/* The readout sits outside the chart, so a finger never covers it. */}
        <p className="text-sm text-muted amount tabular-nums" aria-live="polite">
          <span className="font-medium text-ink">{name} {read + 1}: {formatCents(shownDays[read] ?? 0)}</span>
          {lastDays[read] != null && <> · {lastName} {read + 1}: {formatCents(lastDays[read])}</>}
        </p>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="mt-4 h-44 w-full touch-none"
        onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => setDay(null)}
        role="img" aria-label={`Running spending in ${monthName(month)} against ${monthName(lastMonth)}`}>
        <path d={path(lastDays)} fill="none" stroke="var(--muted)" strokeOpacity={0.45} strokeWidth={2}
          strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
        <path d={`${path(shownDays)}L${x(shownDays.length - 1)},${H - PAD}L${x(0)},${H - PAD}Z`} fill="var(--ink)" fillOpacity={0.06} />
        <path d={path(shownDays)} fill="none" stroke="var(--ink)" strokeWidth={2.5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        {shownDays.length > 0 && (
          <line x1={x(read)} x2={x(read)} y1={PAD} y2={H - PAD} stroke="var(--ink)" strokeOpacity={0.2} vectorEffect="non-scaling-stroke" />
        )}
      </svg>
      <div className="mt-2 flex justify-between text-xs text-muted">
        <span>{name} 1</span>
        <span className="flex items-center gap-4">
          <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded bg-ink" />{name}</span>
          <span className="flex items-center gap-1.5"><span className="h-0 w-4 border-t-2 border-dashed border-muted/60" />{lastName}</span>
        </span>
        <span>{span}</span>
      </div>
    </section>
  );
}
