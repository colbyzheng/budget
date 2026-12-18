import { categoryColor } from "@/lib/category-color";
import { formatCents } from "@/lib/money";

/** A category's bar against its limit, with "$90.00 left" or "$12.00 over" (danger) beside it.
 *  Shared by Home's category rows and /budgets. `thick` grows it inside a fixed 16px slot while the row is pointed at, so nothing below moves. */
export function BudgetBar({ name, leftCents, used, thick = false }: { name: string; leftCents: number; used: number; thick?: boolean }) {
  const over = leftCents < 0;
  return (
    <div className="mt-2 flex h-4 items-center gap-3">
      <div className={`flex-1 overflow-hidden rounded-full bg-line/70 transition-[height] duration-200 ease-out ${thick ? "h-3" : "h-1.5"}`}>
        <div className="slide h-full rounded-full"
          style={{ width: `${Math.min(Math.max(used, 0), 1) * 100}%`, background: over ? "var(--danger)" : categoryColor(name) }} />
      </div>
      <span className={`amount shrink-0 text-xs tabular-nums ${over ? "font-medium text-[var(--danger)]" : "text-muted"}`}>
        {formatCents(Math.abs(leftCents))} {over ? "over" : "left"}
      </span>
    </div>
  );
}
