import { categoryColor } from "@/lib/category-color";

/** Room past the limit, so going over still shows: the limit's mark sits at 1 / 1.25 = 80% of the track. */
const ROOM = 1.25;
const pct = (x: number) => `${Math.min(Math.max(x, 0), 1) * 100}%`;

/** A track that fills to `share` (0–1, capped at the end) with a thin mark at `mark`; red once `over`.
 *  Shared by the category rows below and the month's total on /budgets. */
export function Meter({ share, mark, color, over, className = "h-1.5" }: { share: number; mark: number; color: string; over: boolean; className?: string }) {
  return (
    <div className={`relative rounded-full bg-line/70 ${className}`}>
      <div className="absolute inset-0 overflow-hidden rounded-full">
        <div className="slide h-full rounded-full" style={{ width: pct(share), background: over ? "var(--danger)" : color }} />
      </div>
      <span aria-hidden className="absolute -inset-y-1 w-0.5 -translate-x-1/2 rounded-full bg-ink/60" style={{ left: pct(mark) }} />
    </div>
  );
}

/** A category against its limit (Home's rows and /budgets): the mark is the limit, and the bar runs past it in red.
 *  `thick` grows it inside a fixed 16px slot while the row is pointed at, so nothing below moves. */
export function BudgetBar({ name, leftCents, used, thick = false }: { name: string; leftCents: number; used: number; thick?: boolean }) {
  return (
    <div className="mt-2 flex h-4 items-center">
      <Meter share={used / ROOM} mark={1 / ROOM} color={categoryColor(name)} over={leftCents < 0}
        className={`flex-1 transition-[height] duration-200 ease-out ${thick ? "h-3" : "h-1.5"}`} />
    </div>
  );
}
