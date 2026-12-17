// The home page is a board of widgets you can reorder, resize, hide and add back (Colby, Dec 16).

export const WIDGETS = {
  overview: "This month",
  calendar: "Calendar",
  pace: "Pace",
  donut: "Share by category",
  weekday: "By day of the week",
  months: "Month by month",
  events: "Events",
} as const;
export type WidgetId = keyof typeof WIDGETS;
export const SIZES = ["s", "m", "l"] as const; // a third, half, or the full width on a wide screen
export type Size = (typeof SIZES)[number];
export type Layout = { id: WidgetId; size: Size }[];

export const DEFAULT_LAYOUT: Layout = [
  { id: "overview", size: "l" },
  { id: "pace", size: "m" },
  { id: "calendar", size: "m" },
  { id: "donut", size: "s" },
  { id: "weekday", size: "s" },
  { id: "events", size: "s" },
  { id: "months", size: "l" },
];

/** A saved layout, checked: known widgets, known sizes, each once. Anything else → null (use the default). */
export function parseLayout(raw: unknown): Layout | null {
  if (!Array.isArray(raw)) return null;
  const seen = new Set<string>();
  const out: Layout = [];
  for (const w of raw) {
    if (!w || typeof w !== "object") return null;
    const { id: saved, size } = w as Record<string, unknown>;
    const id = saved === "trips" ? "events" : saved; // layouts saved before Trips became Events (Dec 17)
    if (typeof id !== "string" || !(id in WIDGETS) || seen.has(id)) return null;
    if (typeof size !== "string" || !(SIZES as readonly string[]).includes(size)) return null;
    seen.add(id);
    out.push({ id: id as WidgetId, size: size as Size });
  }
  return out;
}
