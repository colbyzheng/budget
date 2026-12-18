// Money helpers. Amounts are integer cents everywhere (CLAUDE.md hard rule).

/** Largest amount an integer cents column holds (Postgres int4): $21,474,836.47. */
export const MAX_CENTS = 2_147_483_647;

/** "$12.50" -> 1250. null if it isn't digits with at most one dot and 2 decimals. */
export function parseCents(input: string): number | null {
  const s = input.trim().replace(/^\$/, "").replace(/,/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const [dollars, cents = ""] = s.split(".");
  return Number(dollars) * 100 + Number(cents.padEnd(2, "0"));
}

/** 2000 -> "$20.00" */
export function formatCents(cents: number): string {
  return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
}

/** 138560 -> "$1,386": whole dollars, rounded (not cut off), for short labels on bars, chips and tiles. */
export function formatWhole(cents: number): string {
  const dollars = Math.round(Math.abs(cents) / 100);
  return `${cents < 0 && dollars ? "-" : ""}$${dollars.toLocaleString("en-US")}`;
}

/** What the others owe when `people` (including you) split a bill evenly.
 *  Rounds down, so you absorb any leftover cent (Colby, Dec 4). $10 / 3 -> 666. */
export function splitOwed(amountCents: number, people: number): number {
  if (!Number.isInteger(people) || people < 2) return 0;
  return Math.floor((amountCents * (people - 1)) / people);
}

/** 666 -> "6.66" (what goes back into an input box). */
export function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2);
}

/** How an amount reads in lists: expense −, transfer no sign, income/reimbursement +. */
export function signedAmount(type: string, cents: number): string {
  const sign = type === "expense" ? "−" : type === "transfer" ? "" : "+";
  return sign + formatCents(cents);
}
