/** "Dec 20 – 28, 2026" style range. */
export function tripDates(start: string, end: string) {
  const f = (d: string, o: Intl.DateTimeFormatOptions) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { ...o, timeZone: "UTC" });
  const sameYear = start.slice(0, 4) === end.slice(0, 4);
  return `${f(start, { month: "short", day: "numeric", ...(sameYear ? {} : { year: "numeric" }) })} – ${f(end, { month: "short", day: "numeric", year: "numeric" })}`;
}
/** Days in the trip, counting both ends. */
export const tripDays = (start: string, end: string) => Math.round((Date.parse(end) - Date.parse(start)) / 86_400_000) + 1;
