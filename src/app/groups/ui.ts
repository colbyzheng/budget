import type { GroupKind } from "@/db/groups";

export const GROUP = {
  event: { one: "Event", many: "Events", base: "/events", example: "Tokyo",
    blurb: "Anything with dates: a trip, move-in week, a formal. Pick the dates; what you spent then is offered to link." },
  chapter: { one: "Chapter", many: "Chapters", base: "/chapters", example: "Amazon internship",
    blurb: "A stretch of life, like an internship or a job: what you earned and spent during it. Leave the end empty while it's still going." },
} satisfies Record<GroupKind, unknown>;

const fmt = (d: string, o: Intl.DateTimeFormatOptions) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { ...o, timeZone: "UTC" });
/** "Dec 20 – 28, 2026", or "Since Jun 2, 2026" while a chapter is still going. */
export function groupDates(start: string, end: string | null) {
  if (!end) return `Since ${fmt(start, { month: "short", day: "numeric", year: "numeric" })}`;
  const sameYear = start.slice(0, 4) === end.slice(0, 4);
  return `${fmt(start, { month: "short", day: "numeric", ...(sameYear ? {} : { year: "numeric" }) })} – ${fmt(end, { month: "short", day: "numeric", year: "numeric" })}`;
}
/** Days in it, counting both ends; an open chapter counts to today. */
export const groupDays = (start: string, end: string | null, today: string) =>
  Math.max(1, Math.round((Date.parse(end ?? today) - Date.parse(start)) / 86_400_000) + 1);
