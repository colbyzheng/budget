import { formatCents } from "@/lib/money";
import { card, cardTitle, monthName } from "./ui";

/** The month as a calendar: each day shaded by what you spent (darker = more), the amount under the date.
 *  Shows rhythm the line can't: weekends, paydays, the one big day. */
export function Calendar({ month, days, today }: { month: string; days: number[]; today: number | null }) {
  const lead = new Date(`${month}-01T12:00:00Z`).getUTCDay(); // blank cells before the 1st (weeks start Sunday)
  const max = Math.max(1, ...days);
  return (
    <section className={card}>
      <h2 className={cardTitle}>Calendar</h2>
      <p className="text-sm text-muted">Darker days cost more</p>
      <div className="mt-4 grid grid-cols-7 gap-1 text-center text-[11px]">
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => <span key={i} className="pb-1 font-medium text-muted">{d}</span>)}
        {Array.from({ length: lead }, (_, i) => <span key={`b${i}`} />)}
        {days.map((c, i) => {
          const future = today != null && i + 1 > today;
          const share = c > 0 ? 0.12 + (c / max) * 0.78 : 0; // never fully ink, so the date stays readable
          const dark = share > 0.5;
          return (
            <div key={i} title={`${monthName(month, true)} ${i + 1}: ${formatCents(c)}`}
              className={`relative flex aspect-square max-h-14 w-full min-w-0 flex-col items-center justify-center rounded-lg transition-transform duration-150 ease-out hover:z-10 hover:scale-125 hover:shadow-lg ${future ? "opacity-35" : ""} ${today === i + 1 ? "ring-2 ring-ink ring-offset-1 ring-offset-surface" : ""}`}
              style={{ background: c > 0 ? `color-mix(in srgb, var(--cat-food) ${share * 100}%, var(--surface))` : "color-mix(in srgb, var(--line) 55%, transparent)", color: dark ? "white" : undefined }}>
              <span className="font-semibold leading-none">{i + 1}</span>
              {c !== 0 && <span className={`amount mt-0.5 hidden leading-none tabular-nums sm:block ${dark ? "text-white/85" : "text-muted"}`}>{Math.round(c / 100)}</span>}
            </div>
          );
        })}
      </div>
    </section>
  );
}
