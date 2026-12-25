import Link from "next/link";
import { FORWARD, TAB } from "../nav";
import type { GroupSummary } from "@/db/groups";
import { formatCents } from "@/lib/money";
import { groupDates, groupDays } from "../groups/ui";
import { card, cardTitle } from "./ui";

/** Events side by side: total as a bar, cost per day beside it (a long cheap event vs a short pricey one).
 *  An event happening now is in ink and says so. */
export function EventsWidget({ events, today }: { events: GroupSummary[]; today: string }) {
  const shown = events.slice(0, 5);
  const max = Math.max(1, ...shown.map((t) => t.spentCents));
  return (
    <section className={card}>
      <div className="flex items-baseline justify-between">
        <h2 className={cardTitle}>Events</h2>
        <Link href="/events" transitionTypes={TAB} className="text-sm text-muted hover:text-ink">All events</Link>
      </div>
      {shown.length === 0 ? (
        <p className="mt-3 text-sm text-muted">Group an event&apos;s spending in one place. <Link href="/events" className="font-medium text-ink underline underline-offset-2">Add an event</Link></p>
      ) : (
        <ul className="mt-4 space-y-3">
          {shown.map((t) => {
            const now = t.startDate <= today && (!t.endDate || today <= t.endDate);
            return (
              <li key={t.id}>
                <Link href={`/events/${t.id}`} transitionTypes={FORWARD} className="group pressable -mx-2 block rounded-xl px-2 py-1.5 hover:bg-line/40">
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate font-medium">{t.name}{now && <span className="ml-2 rounded-full bg-ink px-1.5 py-0.5 text-[10px] font-semibold text-canvas">Now</span>}</span>
                    <span className="amount shrink-0 font-semibold tabular-nums">{formatCents(t.spentCents)}</span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-line/70 transition-[height] duration-200 group-hover:h-3">
                    <div className={`h-full rounded-full ${now ? "bg-ink" : "bg-[var(--cat-gifts)]"}`} style={{ width: `${(t.spentCents / max) * 100}%` }} />
                  </div>
                  <p className="mt-1 text-xs text-muted">{groupDates(t.startDate, t.endDate)} · <span className="amount">{formatCents(Math.round(t.spentCents / groupDays(t.startDate, t.endDate, today)))}</span>/day</p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
