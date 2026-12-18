// Table filters, read from the page address (?month=2026-11&account=...). Unknown or empty values are ignored.
import { TXN_TYPES, type TxnType } from "./txn-input";

export type Filters = {
  month?: string; // YYYY-MM
  accountId?: string; // matches From OR To (Colby, Dec 4)
  categoryId?: string;
  subcategoryId?: string;
  type?: TxnType;
  eventId?: string;
  chapterId?: string;
  q?: string; // text in the description
  inMonth?: boolean; // a search limited to the month on screen (?scope=month); otherwise it looks through all months
  flow?: Flow; // the tabs: money out, money in, or moving your own money
};

/** The bucket for rows with no category: spendingSums names it, and `?category=none` filters to it. */
export const UNCATEGORIZED = { id: "none", name: "Uncategorized" } as const;

/** Where a category row links. Uncategorized has no page of its own (/categories/none would 404), so it opens
 *  Transactions filtered to rows with no category. */
export function categoryHref(id: string, month?: string, accountId?: string): string {
  const q = [month && `month=${month}`, accountId && `account=${accountId}`].filter(Boolean);
  return id === UNCATEGORIZED.id ? `/transactions?${["category=none", ...q].join("&")}` : `/categories/${id}${q.length ? `?${q.join("&")}` : ""}`;
}

export const FLOWS = { out: "Out", in: "In", transfer: "Transfers" } as const;
export type Flow = keyof typeof FLOWS;

type Params = Record<string, string | string[] | undefined>;

export function parseFilters(params: Params): Filters {
  const get = (k: string) => {
    const v = params[k];
    return (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
  };
  const month = get("month");
  const type = get("type");
  const flow = get("flow");
  return {
    month: month && /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? month : undefined,
    accountId: get("account"),
    categoryId: get("category"),
    subcategoryId: get("category") ? get("subcategory") : undefined,
    type: TXN_TYPES.includes(type as TxnType) ? (type as TxnType) : undefined,
    eventId: get("event"),
    chapterId: get("chapter"),
    q: get("q")?.slice(0, 100),
    inMonth: get("scope") === "month" || undefined,
    flow: flow && flow in FLOWS ? (flow as Flow) : undefined,
  };
}

/** "2026-12" -> ["2026-12-01", "2027-01-01"]: first day of the month and first day of the next. */
export function monthRange(month: string): [string, string] {
  const [y, m] = month.split("-").map(Number);
  const next = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
  return [`${month}-01`, `${next}-01`];
}

/** Month choices for the filter, newest first: `count` months ending at today's, e.g. "2026-12" → "Dec 2026". */
export function recentMonths(today: string, count = 24): { id: string; name: string }[] {
  const [y, m] = today.split("-").map(Number);
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - i, 1)); // Date rolls Jan − 1 back to Dec of last year
    return {
      id: d.toISOString().slice(0, 7),
      name: d.toLocaleString("en-US", { month: "short", year: "numeric", timeZone: "UTC" }),
    };
  });
}
