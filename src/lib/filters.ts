// Table filters, read from the page address (?month=2026-11&account=...). Unknown or empty values are ignored.
import { TXN_TYPES, type TxnType } from "./txn-input";

export type Filters = {
  month?: string; // YYYY-MM
  accountId?: string; // matches From OR To (Colby, Dec 4)
  categoryId?: string;
  subcategoryId?: string;
  type?: TxnType;
  q?: string; // text in the description
};

type Params = Record<string, string | string[] | undefined>;

export function parseFilters(params: Params): Filters {
  const get = (k: string) => {
    const v = params[k];
    return (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
  };
  const month = get("month");
  const type = get("type");
  return {
    month: month && /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? month : undefined,
    accountId: get("account"),
    categoryId: get("category"),
    subcategoryId: get("category") ? get("subcategory") : undefined,
    type: TXN_TYPES.includes(type as TxnType) ? (type as TxnType) : undefined,
    q: get("q")?.slice(0, 100),
  };
}

/** "2026-12" -> ["2026-12-01", "2027-01-01"]: first day of the month and first day of the next. */
export function monthRange(month: string): [string, string] {
  const [y, m] = month.split("-").map(Number);
  const next = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
  return [`${month}-01`, `${next}-01`];
}
