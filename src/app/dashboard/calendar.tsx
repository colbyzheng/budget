import { categoryColor } from "@/lib/category-color";
import { formatCents, formatWhole } from "@/lib/money";
import type { Spending } from "@/lib/spending";
import { card, cardTitle, monthName } from "./ui";

export type Day = { cents: number; categories: Spending[] };

/** The month as a calendar: each day shaded by what you spent (darker = more), the amount under the date.
 *  Point at a day (or tab to it) and it lifts with a small card: that day's total, its strip, and categories.
 *  A day where more came back than went out reads "+$8" in the money-in colour ("+" only means money in). */
export function Calendar({ month, days, today }: { month: string; days: Day[]; today: number | null }) {
  const lead = new Date(`${month}-01T12:00:00Z`).getUTCDay(); // blank cells before the 1st (weeks start Sunday)
  const max = Math.max(1, ...days.map((d) => d.cents));
  return (
    <section className={card}>
      <h2 className={cardTitle}>Calendar</h2>
      <div className="mt-4 grid grid-cols-7 gap-1 text-center text-[11px]">
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => <span key={i} className="pb-1 font-medium text-muted">{d}</span>)}
        {Array.from({ length: lead }, (_, i) => <span key={`b${i}`} />)}
        {days.map(({ cents: c, categories }, i) => {
          const top = lead + i < 7; // first week: its card opens downward, so it stays inside the widget
          const future = today != null && i + 1 > today;
          const share = c > 0 ? 0.12 + (c / max) * 0.78 : 0; // never fully ink, so the date stays readable
          const dark = share > 0.5;
          const col = (lead + i) % 7;
          const spent = categories.filter((x) => x.spentCents > 0).sort((a, b) => b.spentCents - a.spentCents);
          const back = categories.filter((x) => x.spentCents < 0); // paybacks, listed too so the rows add up to the total
          const charged = spent.reduce((t, x) => t + x.spentCents, 0);
          return (
            <div key={i} tabIndex={c !== 0 ? 0 : undefined} aria-label={`${monthName(month, true)} ${i + 1}: ${c < 0 ? `+${formatCents(-c)} back` : formatCents(c)}`}
              className={`group relative flex aspect-square max-h-16 w-full min-w-0 flex-col items-center justify-center rounded-lg outline-none transition-[background-color,box-shadow] duration-300 ease-out hover:z-20 hover:shadow-[0_6px_18px_rgb(0_0_0/0.18)] hover:ring-2 hover:ring-ink/25 focus-visible:z-20 focus-visible:ring-2 focus-visible:ring-ink ${future ? "opacity-35" : ""} ${today === i + 1 ? "ring-2 ring-ink ring-offset-1 ring-offset-surface" : ""}`}
              style={{ background: c > 0 ? `color-mix(in srgb, var(--cat-food) ${share * 100}%, var(--surface))` : "color-mix(in srgb, var(--line) 55%, transparent)", color: dark ? "white" : undefined }}>
              {/* The date is a small corner label; the dollars are what you read. A day with no spending shows only its date. */}
              <span className={`absolute left-1.5 top-1 text-[10px] leading-none ${c !== 0 ? (dark ? "text-white/75" : "text-muted") : "text-muted"}`}>{i + 1}</span>
              {c !== 0 && <span className={`amount mt-1.5 text-[13px] font-semibold leading-none tabular-nums max-sm:text-[11px] ${c < 0 ? "text-back" : ""}`}>{c < 0 ? `+${formatWhole(-c)}` : formatWhole(c)}</span>}
              {/* The day's mini dashboard. Edge columns open inward so it stays inside the card. */}
              {c !== 0 && (
                <div role="tooltip" className={`pointer-events-none absolute z-30 w-52 translate-y-1 ${top ? "top-full mt-2" : "bottom-full mb-2"} rounded-xl border border-line bg-surface p-3 text-left text-xs text-ink opacity-0 shadow-xl transition-[opacity,translate] duration-150 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100 ${
                  col < 2 ? "left-0" : col > 4 ? "right-0" : "left-1/2 -translate-x-1/2"}`}>
                  <p className="text-muted">{new Date(`${month}-${String(i + 1).padStart(2, "0")}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric", timeZone: "UTC" })}</p>
                  <p className={`amount text-lg font-bold tabular-nums ${c < 0 ? "text-back" : ""}`}>{c < 0 ? `+${formatCents(-c)}` : formatCents(c)}</p>
                  {spent.length > 0 && (
                    <div className="mt-2 flex h-2 overflow-hidden rounded-full">
                      {spent.map((x) => <span key={x.id} style={{ width: `${(x.spentCents / charged) * 100}%`, background: categoryColor(x.name) }} />)}
                    </div>
                  )}
                  <ul className="mt-2 space-y-1">
                    {[...spent, ...back].map((x) => (
                      <li key={x.id} className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: categoryColor(x.name) }} />{x.name}</span>
                        <span className={`amount tabular-nums ${x.spentCents < 0 ? "text-back" : ""}`}>{x.spentCents < 0 ? `+${formatCents(-x.spentCents)}` : formatCents(x.spentCents)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          );
        })}
        {/* Always six weeks tall, so a five-week month doesn't shrink the card and move everything below it. */}
        {Array.from({ length: 42 - lead - days.length }, (_, i) => <span key={`a${i}`} aria-hidden className="aspect-square max-h-16" />)}
      </div>
    </section>
  );
}
