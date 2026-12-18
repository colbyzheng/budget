import { formatCents, formatWhole } from "@/lib/money";
import { card, cardTitle } from "./ui";

const NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Average spent per day for each weekday over the last 3 months. The priciest day is in ink, the rest quiet.
 *  A weekday where more came back than went out reads "+$4" in the money-in colour, with no bar. */
export function Weekday({ averages }: { averages: number[] }) {
  const order = [1, 2, 3, 4, 5, 6, 0]; // Monday first, so the weekend sits together at the end
  const max = Math.max(1, ...averages);
  const top = averages.indexOf(Math.max(...averages));
  return (
    <section className={card}>
      <h2 className={cardTitle}>By day of the week <span className="font-normal text-muted">· 3 mo</span></h2>
      <div className="mt-4 flex h-32 items-end gap-1.5">
        {order.map((d) => (
          <div key={d} className="group flex h-full flex-1 flex-col items-center justify-end gap-1" title={`${NAMES[d]}: ${averages[d] < 0 ? `+${formatCents(-averages[d])} back` : formatCents(averages[d])} a day`}>
            {/* Hover darkens the label and bar; nothing scales, so the numbers never stretch. */}
            <span className={`amount text-[10px] tabular-nums transition-colors ${averages[d] < 0 ? "text-back" : d === top ? "font-semibold" : "text-muted group-hover:text-ink"}`}>
              {averages[d] < 0 ? `+${formatWhole(-averages[d])}` : formatWhole(averages[d])}
            </span>
            <div className="flex w-full flex-1 items-end">
              <div className={`slide w-full rounded-md ${d === top ? "bg-ink" : "bg-line group-hover:bg-muted/50"}`} style={{ height: `${Math.max(2, (averages[d] / max) * 100)}%` }} />
            </div>
            <span className={`text-[11px] ${d === top ? "font-semibold" : "text-muted"}`}>{NAMES[d].slice(0, 2)}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
