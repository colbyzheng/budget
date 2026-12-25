"use client";
import { useState } from "react";
import { formatCents } from "@/lib/money";
import { card, monthName, splitCents } from "../dashboard/ui";
import { useTween } from "../use-tween";
import { AreaChart } from "./area-chart";

/** Net worth hero: the number, its change since last month, the line (drag it to read past months),
 *  and one bar of what you have against what you owe (Monarch's assets / liabilities). The number and bar sit on
 *  their own tinted panel, the height of the chart, so the total is anchored instead of floating in white space. */
export function NetWorth({ months, series, assets, owed }: { months: string[]; series: number[]; assets: number; owed: number }) {
  const [at, setAt] = useState<number | null>(null);
  const i = at ?? series.length - 1;
  const shown = useTween(series[i] ?? 0, at == null ? 400 : 120); // scrubbing follows the finger closely
  const prev = series[i - 1];
  const [dollars, cents] = splitCents(Math.abs(shown));
  const assetShare = assets + owed > 0 ? (assets / (assets + owed)) * 100 : 100;
  const up = prev != null && series[i] >= prev;

  return (
    // max-sm:pb-11: the chart's month labels hang 24px below its fixed height
    <section className={`${card} max-sm:pb-11`}>
      <div className="grid gap-4 sm:gap-6 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
        <div className="nw-panel flex flex-col justify-between gap-6 rounded-xl p-4">
          <div>
            <p className="text-sm font-medium text-muted">Net worth{at != null && ` · end of ${monthName(months[i])}`}</p>
            <div className="mt-2 flex flex-col items-start gap-2">
              <p className="amount text-[2.75rem] font-semibold leading-none tracking-[-0.025em] tabular-nums sm:text-5xl">
                {shown < 0 ? "−" : ""}{dollars}<span className="text-[0.5em] font-medium tracking-normal text-muted">{cents}</span>
              </p>
              {prev != null && (
                <span className={`rounded-full px-2 py-0.5 text-sm font-medium ${up ? "nw-up text-back" : "nw-down"}`}>
                  <span className="amount tabular-nums">{up ? "↑" : "↓"} {formatCents(Math.abs(series[i] - prev))}</span>
                  <span className="font-normal text-muted"> vs {monthName(months[i - 1], true)}</span>
                </span>
              )}
            </div>
          </div>
          <div>
            <div className="flex h-2 overflow-hidden rounded-full bg-line">
              <span className="slide bg-[var(--back)]" style={{ width: `${assetShare}%` }} />
              <span className="slide flex-1 bg-ink/70" />
            </div>
            <div className="mt-2 flex justify-between text-sm">
              <span><span className="text-muted">Have </span><span className="amount font-medium tabular-nums">{formatCents(assets)}</span></span>
              <span><span className="text-muted">Owe </span><span className="amount font-medium tabular-nums">{formatCents(owed)}</span></span>
            </div>
          </div>
        </div>
        <AreaChart series={series} labels={months.map((m) => monthName(m, true))} onScrub={setAt} className="h-32 sm:h-48" />
      </div>
    </section>
  );
}
