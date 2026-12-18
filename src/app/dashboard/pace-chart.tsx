"use client";
import { useEffect, useRef, useState } from "react";
import { formatCents, formatWhole } from "@/lib/money";
import { Modal } from "../modal";
import { Icon } from "../ui-icon";
import { card, cardTitle, monthName } from "./ui";

/** `label`: the control's "1M"; `short`: the text "vs Nov" / "vs 3-mo avg"; `days`: empty when that period has no data. */
export type Comparison = { id: string; label: string; short: string; days: number[] };
type Props = { month: string; days: number[]; today: number | null; comparisons: Comparison[] };

/** Running spending through the month against the average of the last 1, 3, 6 or 12 months (a stock app's
 *  1M / 3M / 6M / 1Y control, dotted line). Drag across it and the big number becomes that day's (Robinhood scrubbing). */
export function PaceChart({ month, days, today, comparisons }: Props) {
  const usable = comparisons.filter((c) => c.days.length > 0);
  const [vsId, setVsId] = useState(usable[0]?.id);
  const [day, setDay] = useState<number | null>(null); // 0-based day being read
  const [full, setFull] = useState(false);
  const vs = usable.find((c) => c.id === vsId) ?? usable[0];
  const at = comparisons.findIndex((c) => c.id === vs?.id);
  const shown = today ? days.slice(0, today) : days; // the future hasn't happened yet
  const read = Math.min(day ?? shown.length - 1, shown.length - 1);
  const diff = vs && vs.days[read] != null ? shown[read] - vs.days[read] : null;
  const name = monthName(month, true);

  const header = (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className={cardTitle}>Pace</h2>
        <p className="amount mt-1 text-2xl font-bold tracking-tight tabular-nums">{formatCents(shown[read] ?? 0)}</p>
        <p className="text-sm text-muted">
          by {name} {read + 1}
          {diff != null && vs && (
            <> · <span className={`amount ${diff > 0 ? "text-ink" : "text-back"}`}>{diff > 0 ? "↑" : "↓"} {formatCents(Math.abs(diff))}</span> vs {vs.short}</>
          )}
        </p>
      </div>
      <div className="flex items-center gap-1">
        {usable.length > 0 && comparisons.length > 1 && (
          // One pill slides to the chosen period (same motion as the Transactions tabs).
          <div role="radiogroup" aria-label="Compare with" className="relative grid rounded-full bg-line/70 p-1 text-xs font-medium"
            style={{ "--i": at, "--n": comparisons.length, gridTemplateColumns: `repeat(${comparisons.length}, 1fr)` } as React.CSSProperties}>
            <span aria-hidden className="slide absolute inset-y-1 left-1 w-[calc(100%/var(--n)-2px)] translate-x-[calc(var(--i)*100%)] rounded-full bg-surface shadow-sm" />
            {comparisons.map((c) => (
              <button key={c.id} type="button" role="radio" aria-checked={c.id === vs?.id} aria-label={`Compare with ${c.short}`}
                disabled={c.days.length === 0} onClick={() => setVsId(c.id)}
                className={`relative min-h-8 min-w-10 rounded-full px-2 transition-colors duration-300 disabled:opacity-35 pointer-coarse:min-h-10 ${c.id === vs?.id ? "text-ink" : "text-muted enabled:hover:text-ink"}`}>
                {c.label}
              </button>
            ))}
          </div>
        )}
        {!full && (
          <button type="button" aria-label="Full view" onClick={() => setFull(true)}
            className="flex size-9 items-center justify-center rounded-full text-muted hover:bg-line/60 hover:text-ink">
            <Icon size={16} d="M12 3h5v5M8 17H3v-5M17 3l-6 6M3 17l6-6" />
          </button>
        )}
      </div>
    </div>
  );

  const chart = (tall: boolean) => (
    <Lines days={shown} span={Math.max(days.length, vs?.days.length ?? 0)} vs={vs} read={read} setDay={setDay}
      tall={tall} label={`Running spending in ${monthName(month)}${vs ? ` against ${vs.short}` : ""}`} />
  );

  return (
    <section className={card}>
      {header}
      {chart(false)}
      <Legend name={name} vs={vs} end={Math.max(days.length, vs?.days.length ?? 0)} />
      <Modal width="wide" open={full} onClose={() => setFull(false)}>
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1">{header}</div>
          <button type="button" aria-label="Close" onClick={() => setFull(false)}
            className="-mr-2 -mt-1 flex size-11 items-center justify-center rounded-full text-muted hover:bg-line/60 hover:text-ink">
            <Icon size={18} d="M5 5l10 10M15 5L5 15" />
          </button>
        </div>
        {chart(true)}
        <Legend name={name} vs={vs} end={Math.max(days.length, vs?.days.length ?? 0)} />
      </Modal>
    </section>
  );
}

const W = 600, PAD = 6;

/** The two lines. `tall` (Full view) adds y-axis gridlines with amounts. */
function Lines({ days, span, vs, read, setDay, tall, label }: {
  days: number[]; span: number; vs?: Comparison; read: number; setDay: (d: number | null) => void; tall: boolean; label: string;
}) {
  const H = tall ? 320 : 180;
  const past = useTweenLine(vs?.days ?? []); // the dotted line morphs to a new period instead of jumping
  const top = Math.max(1, ...days, ...past);
  const x = (i: number) => PAD + (i / Math.max(1, span - 1)) * (W - 2 * PAD);
  const y = (c: number) => H - PAD - (Math.max(0, c) / top) * (H - 2 * PAD);
  const path = (vals: number[]) => vals.map((c, i) => `${i ? "L" : "M"}${x(i)},${y(c)}`).join("");
  const ticks = tall ? [0.25, 0.5, 0.75, 1].map((f) => Math.round(top * f)) : [];
  const pick = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setDay(Math.min(Math.max(Math.round(((e.clientX - r.left) / r.width) * (span - 1)), 0), days.length - 1));
  };
  return (
    <div className="relative mt-4">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className={`w-full touch-none ${tall ? "h-80" : "h-44"}`}
        data-no-swipe onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => setDay(null)} role="img" aria-label={label}>
        {ticks.map((t) => (
          <line key={t} x1={0} x2={W} y1={y(t)} y2={y(t)} stroke="var(--line)" vectorEffect="non-scaling-stroke" />
        ))}
        {vs && (
          <path d={path(past)} fill="none" stroke="var(--muted)" strokeOpacity={0.5} strokeWidth={2}
            strokeDasharray="2 5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        )}
        <path d={`${path(days)}L${x(days.length - 1)},${H - PAD}L${x(0)},${H - PAD}Z`} fill="var(--ink)" fillOpacity={0.06} />
        <path d={path(days)} fill="none" stroke="var(--ink)" strokeWidth={2.5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        {days.length > 0 && (
          <line x1={x(read)} x2={x(read)} y1={PAD} y2={H - PAD} stroke="var(--ink)" strokeOpacity={0.25} vectorEffect="non-scaling-stroke" />
        )}
      </svg>
      {days.length > 0 && (
        <span aria-hidden className="pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-ink"
          style={{ left: `${(x(read) / W) * 100}%`, top: `${(y(days[read]) / H) * 100}%` }} />
      )}
      {ticks.map((t) => (
        <span key={t} className="amount pointer-events-none absolute left-0 -translate-y-full pb-0.5 text-[11px] text-muted tabular-nums"
          style={{ top: `${(y(t) / H) * 100}%` }}>
          {formatWhole(t)}
        </span>
      ))}
    </div>
  );
}

function Legend({ name, vs, end }: { name: string; vs?: Comparison; end: number }) {
  return (
    <div className="mt-2 flex justify-between text-xs text-muted">
      <span>{name} 1</span>
      <span className="flex items-center gap-4">
        <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded bg-ink" />{name}</span>
        {vs && <span className="flex items-center gap-1.5"><span className="w-4 border-t-2 border-dotted border-muted/70" />{vs.short}</span>}
      </span>
      <span>{end}</span>
    </div>
  );
}

/** A line that glides point by point to new values (450ms, ease-out), so switching 1M → 3M morphs the dotted line.
 *  Lines of different lengths (28 vs 31 days) pad with their last value. Reduced motion: jumps. */
function useTweenLine(target: number[], ms = 450) {
  const [shown, setShown] = useState(target);
  const from = useRef(target);
  const key = target.join();
  useEffect(() => {
    const start = from.current;
    if (start.join() === key || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      from.current = target;
      setShown(target);
      return;
    }
    const at = (a: number[], i: number) => a[i] ?? a.at(-1) ?? 0;
    const t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / ms), e = 1 - (1 - p) ** 3;
      const v = target.map((c, i) => at(start, i) + (c - at(start, i)) * e);
      from.current = v;
      setShown(v);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps -- `key` stands for the values
  return shown;
}
