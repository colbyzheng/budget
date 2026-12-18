"use client";
import { useState } from "react";
import { formatCents } from "@/lib/money";
import { card, monthName, splitCents } from "../dashboard/ui";
import { useTween } from "../use-tween";
import { AreaChart } from "./area-chart";

/** Net worth hero: the number, its change since last month, the line (drag it to read past months),
 *  and one bar of what you have against what you owe (Monarch's assets / liabilities). */
export function NetWorth({ months, series, assets, owed }: { months: string[]; series: number[]; assets: number; owed: number }) {
  const [at, setAt] = useState<number | null>(null);
  const i = at ?? series.length - 1;
  const shown = useTween(series[i] ?? 0, at == null ? 400 : 120); // scrubbing follows the finger closely
  const prev = series[i - 1];
  const [dollars, cents] = splitCents(Math.abs(shown));
  const assetShare = assets + owed > 0 ? (assets / (assets + owed)) * 100 : 100;

  return (
    <section className={card}>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:items-end">
        <div>
          <p className="text-sm font-medium text-muted">Net worth{at != null && ` · end of ${monthName(months[i])}`}</p>
          <p className="amount mt-1 text-[clamp(2.75rem,7vw,4rem)] font-bold leading-none tracking-[-0.035em] tabular-nums">
            {shown < 0 ? "−" : ""}{dollars}<span className="text-[0.45em] font-semibold tracking-normal text-muted">{cents}</span>
          </p>
          {prev != null && (
            <p className="mt-2 text-sm text-muted">
              <span className={`amount font-medium ${series[i] >= prev ? "text-back" : "text-ink"}`}>
                {series[i] >= prev ? "+" : "−"}{formatCents(Math.abs(series[i] - prev))}
              </span> vs {monthName(months[i - 1])}
            </p>
          )}
          <div className="mt-6">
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
        <AreaChart series={series} labels={months.map((m) => monthName(m, true))} onScrub={setAt} className="h-48" />
      </div>
    </section>
  );
}
