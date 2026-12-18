// Bank CSV import (Dec 18). Reads a bank's or card's export and finds the rows the app doesn't have yet.
// Colby's rule: a bank row is already in the app when the same account has the same amount within 3 days;
// each app row can match only one bank row (two $2.90 SEPTA rides stay two rides).

/** One line of a bank file: money out is positive, money in is negative (a card's view of a purchase). */
export type BankRow = { date: string; description: string; cents: number };
/** An app transaction, as it moved this account: negative = money out (Colby's accountBalance sign). */
export type AppRow = { id: string; date: string; cents: number };

const days = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / 864e5;

/** The bank rows with no partner in the app. Closest date wins when two app rows could match. */
export function newBankRows(bank: BankRow[], app: AppRow[], within = 3): BankRow[] {
  const used = new Set<string>();
  return bank.filter((b) => {
    const match = app
      .filter((a) => !used.has(a.id) && a.cents === -b.cents && days(a.date, b.date) <= within)
      .sort((x, y) => days(x.date, b.date) - days(y.date, b.date))[0];
    if (match) used.add(match.id);
    return !match;
  });
}

// Money in is income (a paycheck) unless it looks like someone paying Colby back.
const PAYBACK = /venmo|zelle|cash ?app|paypal|payment from|refund/i;

/** A bank row's starting type: money out = expense; money in = a payback only when it clearly is one, else income. */
export const guessType = (r: BankRow): "expense" | "income" | "reimbursement" =>
  r.cents > 0 ? "expense" : PAYBACK.test(r.description) ? "reimbursement" : "income";

/** Splits one CSV line, honouring "quoted, fields". */
function cells(line: string): string[] {
  const out: string[] = [];
  let cur = "", quoted = false;
  for (const ch of line) {
    if (ch === '"') quoted = !quoted;
    else if (ch === "," && !quoted) { out.push(cur.trim()); cur = ""; }
    else cur += ch;
  }
  return [...out, cur.trim()];
}
const toCents = (s: string) => (s ? Math.round(Number(s.replace(/[$,\s]/g, "")) * 100) : 0);
function toIso(s: string): string | null {
  const us = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (us) return `${us[3].length === 2 ? `20${us[3]}` : us[3]}-${us[1].padStart(2, "0")}-${us[2].padStart(2, "0")}`;
  return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null;
}

/** Reads the common US bank layouts by their header names:
 *  BofA card (Posted Date, Payee, Amount: purchases negative), BofA checking (Date, Description, Amount),
 *  Capital One (Transaction Date, Description, Debit, Credit). Returns null when it can't tell the columns. */
export function parseBankCsv(text: string): BankRow[] | null {
  const lines = text.replace(/\r/g, "").split("\n").filter((l) => l.trim());
  const at = lines.findIndex((l) => /date/i.test(l) && /(amount|debit)/i.test(l)); // skips summary lines above the header
  if (at < 0) return null;
  const head = cells(lines[at]).map((h) => h.toLowerCase());
  const col = (...names: string[]) => head.findIndex((h) => names.some((n) => h === n));
  const date = col("transaction date", "posted date", "date"), desc = col("payee", "description", "name");
  const amount = col("amount"), debit = col("debit"), credit = col("credit");
  if (date < 0 || desc < 0 || (amount < 0 && debit < 0)) return null;
  const rows: BankRow[] = [];
  for (const line of lines.slice(at + 1)) {
    const c = cells(line);
    const iso = toIso(c[date] ?? "");
    if (!iso) continue; // "Beginning balance" and other non-rows
    // Amount columns are signed from the account's side (−12.50 = spent); Debit/Credit columns are both positive.
    const cents = amount >= 0 ? -toCents(c[amount]) : toCents(c[debit]) - toCents(c[credit]);
    if (cents) rows.push({ date: iso, description: c[desc], cents });
  }
  return rows;
}
