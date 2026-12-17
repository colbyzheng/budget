import { formatCents } from "@/lib/money";
import { card, cardTitle } from "./ui";

const NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Average spent per day for each weekday over the last 3 months. The priciest day is in ink, the rest quiet. */
export function Weekday({ averages }: { averages: number[] }) {
  const order = [1, 2, 3, 4, 5, 6, 0]; // Monday first, so the weekend sits together at the end
  const max = Math.max(1, ...averages);
  const top = averages.indexOf(Math.max(...averages));
  return (
    <section className={card}>
      <h2 className={cardTitle}>By day of the week</h2>
      <p className="text-sm text-muted">Average per day, last 3 months</p>
      <div className="mt-4 flex h-32 items-end gap-1.5">
        {order.map((d) => (
          <div key={d} className="group flex h-full flex-1 flex-col items-center justify-end gap-1" title={`${NAMES[d]}: ${formatCents(averages[d])} a day`}>
            <span className={`amount text-[10px] tabular-nums transition-transform group-hover:scale-125 ${d === top ? "font-semibold" : "text-muted group-hover:text-ink"}`}>{Math.round(averages[d] / 100)}</span>
            <div className="flex w-full flex-1 items-end">
              <div className={`w-full origin-bottom rounded-md transition-[transform,background-color] duration-150 ease-out group-hover:scale-x-110 group-hover:scale-y-105 ${d === top ? "bg-ink" : "bg-line group-hover:bg-muted/50"}`} style={{ height: `${Math.max(2, (averages[d] / max) * 100)}%` }} />
            </div>
            <span className={`text-[11px] ${d === top ? "font-semibold" : "text-muted"}`}>{NAMES[d].slice(0, 2)}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
