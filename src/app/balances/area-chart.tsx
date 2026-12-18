"use client";
import { useId, useState } from "react";

/** A filled line over time. Point at (or drag along) it to read a month: `onScrub` gets that index,
 *  or null when you leave, so the big number above can show it (Robinhood). Points are month ends. */
export function AreaChart({ series, labels, onScrub, className = "h-40", tone = "var(--ink)" }: {
  series: number[]; labels: string[]; onScrub?: (i: number | null) => void; className?: string; tone?: string;
}) {
  const id = useId();
  const [at, setAt] = useState<number | null>(null);
  const lo = Math.min(0, ...series), hi = Math.max(1, ...series);
  const x = (i: number) => (series.length < 2 ? 50 : (i / (series.length - 1)) * 100);
  const y = (c: number) => 96 - ((c - lo) / (hi - lo || 1)) * 88;
  const line = series.map((c, i) => `${x(i)},${y(c)}`).join(" ");
  const pick = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const i = Math.round(((e.clientX - r.left) / r.width) * (series.length - 1));
    const clamped = Math.max(0, Math.min(series.length - 1, i));
    setAt(clamped);
    onScrub?.(clamped);
  };
  const leave = () => { setAt(null); onScrub?.(null); };

  return (
    <div className={className}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full touch-none overflow-visible"
        onPointerMove={pick} onPointerDown={pick} onPointerLeave={leave} onPointerUp={(e) => e.pointerType !== "mouse" && leave()}
        role="img" aria-label={labels.map((l, i) => `${l}: ${(series[i] / 100).toFixed(2)}`).join(", ")}>
        <defs>
          <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor={tone} stopOpacity="0.18" />
            <stop offset="1" stopColor={tone} stopOpacity="0" />
          </linearGradient>
        </defs>
        {lo < 0 && <line x1="0" x2="100" y1={y(0)} y2={y(0)} stroke="var(--line)" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />}
        <polygon points={`0,100 ${line} 100,100`} fill={`url(#${id})`} className="slide" />
        <polyline points={line} fill="none" stroke={tone} strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        {at != null && (
          <>
            <line x1={x(at)} x2={x(at)} y1="0" y2="100" stroke="var(--muted)" strokeOpacity="0.5" vectorEffect="non-scaling-stroke" />
            <circle cx={x(at)} cy={y(series[at])} r="1.6" fill={tone} vectorEffect="non-scaling-stroke" />
          </>
        )}
      </svg>
      <div className="mt-2 flex justify-between text-xs text-muted">
        {labels.map((l, i) => <span key={i} className={at === i ? "font-medium text-ink" : undefined}>{l}</span>)}
      </div>
    </div>
  );
}
