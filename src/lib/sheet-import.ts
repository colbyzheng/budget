// M4: one row of the old Google Sheet → one transaction (Colby's rules, Dec 6). Names, not ids:
// the import script looks the names up in the database afterwards.
import { createHash } from "node:crypto";
import type { TxnInput, TxnType } from "./txn-input";

export type SheetRow = { date: string; price: string; type: string; form: string; description: string };
export type MappedRow = {
  date: string; // YYYY-MM-DD
  amountCents: number;
  type: TxnType;
  account: string;
  toAccount: string | null;
  category: string | null;
  incomeSource: TxnInput["incomeSource"];
  description: string;
  rounded: boolean; // the sheet had a fraction of a cent (e.g. 577.748), so it was rounded
};

const CATEGORIES = ["Food", "Transport", "Event/Tickets", "Purchases", "Fun", "Subscriptions", "Gifts"];
// The app's name for a sheet category. "Event/Tickets" became "Tickets" (Dec 17) so "Event" means a grouping.
// Rows keep the sheet's name until they are written, so their import ids (which hash it) never change.
const APP_NAME: Record<string, string> = { "Event/Tickets": "Tickets" };
export const appCategory = (sheetName: string) => APP_NAME[sheetName] ?? sheetName;
// "Form of Transaction" → account. The sheet only says "Credit", not which card.
const FORMS: Record<string, string> = {
  Credit: "Credit (unspecified)", Debit: "BofA Checking", Cash: "Cash", WBL: "WBL (ClinCard)",
};
// "Investing" rows are transfers; the description names where the money went.
const INVEST_TO: [RegExp, string][] = [[/hysa/i, "Pibank HYSA"], [/brok/i, "Fidelity Brokerage"], [/roth/i, "Fidelity Roth IRA"]];

export function mapRow(r: SheetRow): MappedRow | { error: string } {
  const date = toIsoDate(r.date.trim());
  if (!date) return { error: `bad date "${r.date}"` };
  const money = toCents(r.price);
  if (!money || money.cents === 0) return { error: `bad price "${r.price}"` };
  const account = FORMS[r.form.trim()];
  if (!account) return { error: `unknown form "${r.form}"` };
  const description = r.description.trim();
  const base = { date, amountCents: money.cents, account, description, rounded: money.rounded, incomeSource: null };

  if (r.type.trim() === "Investing") {
    const to = INVEST_TO.find(([re]) => re.test(description))?.[1];
    if (!to || !money.negative) return { error: `can't tell where investing row "${description}" went` };
    return { ...base, type: "transfer", toAccount: to, category: null };
  }
  // Money in with no category is income (Colby, Dec 6): "Work" = job (WBL pay), blank = family (Mom, Dad).
  const source = ({ Work: "job", "": "family" } as const)[r.type.trim() as "Work" | ""];
  if (source && !money.negative) return { ...base, type: "income", toAccount: null, category: null, incomeSource: source };
  const category = CATEGORIES.find((c) => c === r.type.trim());
  if (!category) return { error: `unknown type "${r.type}"` };
  // Negative = money out (expense). Positive = money back, e.g. a Zelle (reimbursement, unlinked).
  return { ...base, type: money.negative ? "expense" : "reimbursement", toAccount: null, category };
}

/** "11/1/2026" → "2026-11-01"; null if it isn't a real date. */
function toIsoDate(s: string): string | null {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  if (!m) return null;
  const iso = `${m[3]}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`;
  return new Date(`${iso}T00:00:00Z`).toISOString().startsWith(iso) ? iso : null;
}

/** "-$1,000.00" → 100000 cents, negative. Done on the text, never as a float; a 3rd decimal rounds half up. */
export function toCents(s: string): { cents: number; negative: boolean; rounded: boolean } | null {
  const t = s.replace(/[$,\s]/g, "");
  const m = /^(-?)(\d+)(?:\.(\d+))?$/.exec(t);
  if (!m) return null;
  const frac = m[3] ?? "";
  const roundUp = frac.length > 2 && frac[2] >= "5" ? 1 : 0;
  return {
    cents: Number(m[2]) * 100 + Number(frac.padEnd(2, "0").slice(0, 2)) + roundUp,
    negative: m[1] === "-",
    rounded: frac.length > 2 && /[1-9]/.test(frac.slice(2)),
  };
}

/** Net cents per sheet column (Food, …, Investing), the way the sheet's own totals add up:
 *  money out is negative, money back is positive, income has no column. */
export function categoryTotals(rows: MappedRow[]): Map<string, number> {
  const totals = new Map<string, number>();
  for (const r of rows) {
    const column = r.type === "transfer" ? "Investing" : r.category;
    if (!column) continue;
    const signed = r.type === "expense" || r.type === "transfer" ? -r.amountCents : r.amountCents;
    totals.set(column, (totals.get(column) ?? 0) + signed);
  }
  return totals;
}

/** One id per row, built from what the row says, so re-running the import skips rows it already added.
 *  Identical rows (two $2.90 Septa events the same day) get #1, #2, so neither is mistaken for a repeat. */
export function importIds(rows: MappedRow[]): string[] {
  const seen = new Map<string, number>();
  return rows.map((r) => {
    const key = [r.date, r.amountCents, r.type, r.account, r.toAccount, r.category, r.description.toLowerCase()].join("|");
    const n = (seen.get(key) ?? 0) + 1;
    seen.set(key, n);
    return `sheet:${createHash("sha256").update(`${key}#${n}`).digest("hex").slice(0, 16)}`;
  });
}
