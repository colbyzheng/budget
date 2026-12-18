// Subscription spotting (Dec 18). Colby's rule: the same description, nearly the same amount (within $1),
// about a month apart (25–35 days), at least 3 times in a row. Plus his override: you can add one it
// missed, or remove one it got wrong (a pin), by its description.
import { todayLocal } from "./dates";

export type Charge = { date: string; description: string; cents: number };
export type Pin = { key: string; keep: boolean }; // keep: true = always a subscription, false = never
/** due: the next charge is today or up to a few days past (banks post late); late: well past with no new charge. */
export type SubStatus = "upcoming" | "due" | "late";
export type Subscription = { key: string; name: string; cents: number; last: string; next: string; status: SubStatus; count: number; pinned: boolean };
const GRACE_DAYS = 3;

/** "SPOTIFY USA 877-..." and "Spotify" group together: lower case, letters only, first word or two. */
export const subKey = (d: string) => d.toLowerCase().replace(/[^a-z ]/g, " ").trim().split(/\s+/).slice(0, 2).join(" ");

const gap = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 864e5;
const plusMonth = (d: string) => {
  const x = new Date(`${d}T12:00:00Z`);
  x.setUTCMonth(x.getUTCMonth() + 1);
  return x.toISOString().slice(0, 10);
};

/** Longest run, ending at the newest charge, where each step is ~monthly and within $1 of the one before. */
function monthlyRun(list: Charge[]): number {
  let run = 1;
  for (let i = list.length - 1; i > 0; i--) {
    const g = gap(list[i - 1].date, list[i].date);
    if (g < 25 || g > 35 || Math.abs(list[i].cents - list[i - 1].cents) > 100) break;
    run++;
  }
  return run;
}

/** "next" stays the date it was expected until a new charge arrives; only that rolls it forward. */
const statusOf = (next: string, today: string): SubStatus =>
  next > today ? "upcoming" : gap(next, today) <= GRACE_DAYS ? "due" : "late";

export function findSubscriptions(charges: Charge[], pins: Pin[] = [], today = todayLocal()): Subscription[] {
  const groups = Map.groupBy(charges.filter((c) => subKey(c.description)), (c) => subKey(c.description));
  const pin = new Map(pins.map((p) => [p.key, p.keep]));
  const out: Subscription[] = [];
  for (const [key, list] of groups) {
    list.sort((a, b) => a.date.localeCompare(b.date));
    const run = monthlyRun(list);
    if (pin.get(key) === false || (run < 3 && pin.get(key) !== true)) continue;
    const last = list.at(-1)!;
    const next = plusMonth(last.date);
    out.push({ key, name: last.description, cents: last.cents, last: last.date, next, status: statusOf(next, today), count: run, pinned: pin.has(key) });
  }
  return out.sort((a, b) => a.next.localeCompare(b.next));
}
