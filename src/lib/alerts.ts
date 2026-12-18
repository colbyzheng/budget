// Spending alerts (Colby, Dec 18): a warning once this month's net spending passes $500.
// Net = expenses − reimbursements, all categories; transfers and income never count (see spending.ts).
import { formatCents } from "./money";

/** $500, in cents. Shared by the Home banner and the phone push. */
export const MONTHLY_WARNING_CENTS = 50000;
/** The month's total budget (Colby, Dec 18): every category's net spending counts toward it, capped or not,
 *  and the category limits needn't add up to it. The $500 warning stays a separate, earlier line. */
export const MONTHLY_BUDGET_CENTS = 75000;
/** "$500", for the banner, the switch and the push text. */
export const WARNING_LINE = formatCents(MONTHLY_WARNING_CENTS).replace(/\.00$/, "");

/** True only for the save that takes the month from at-or-under the line to over it, so the push goes out
 *  once a month: later saves are already over, and dropping back under then rising again is a new crossing. */
export const crossedWarning = (beforeCents: number, afterCents: number, limit = MONTHLY_WARNING_CENTS) =>
  beforeCents <= limit && afterCents > limit;
