import { MONTHLY_BUDGET_CENTS, MONTHLY_WARNING_CENTS } from "@/lib/alerts";
import { formatWhole } from "@/lib/money";
import { Meter } from "../dashboard/budget-bar";

/** The month's net spending against the $750 budget, marked at the $500 warning; red once past $750. */
export function MonthMeter({ spentCents }: { spentCents: number }) {
  const mark = MONTHLY_WARNING_CENTS / MONTHLY_BUDGET_CENTS;
  return (
    <div className="mt-6 sm:mt-8">
      <Meter share={spentCents / MONTHLY_BUDGET_CENTS} mark={mark} color="var(--ink)" over={spentCents > MONTHLY_BUDGET_CENTS} className="h-3" />
      <div className="relative mt-2 h-4 text-xs tabular-nums text-muted">
        <span className="amount absolute -translate-x-1/2" style={{ left: `${mark * 100}%` }}>{formatWhole(MONTHLY_WARNING_CENTS)}</span>
        <span className="amount absolute right-0">{formatWhole(MONTHLY_BUDGET_CENTS)}</span>
      </div>
    </div>
  );
}
