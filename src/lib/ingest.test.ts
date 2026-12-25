import { expect, test } from "vitest";
import { isRetry, matchCard, parseAmount, parseEvent, toTransaction } from "./ingest";

test("parseAmount: Shortcut text to integer cents, refusing anything unclear", () => {
  expect(["$12.34", "12.34", "1,234.50", " USD 7 ", "$0.5"].map(parseAmount)).toEqual([1234, 1234, 123450, 700, 50]);
  expect(["-$5.00", "\u2212$5", "($5.00)"].map(parseAmount)).toEqual([-500, -500, -500]); // money in
  expect(["12,34", "0", "$0.00", "12.345", "abc", "", "21474836.48", "1e3"].map(parseAmount)).toEqual(Array(8).fill(null));
});

test("an event becomes a transaction: card finds the account, a rule picks the category, a repeat is dropped", () => {
  const accounts = [{ id: "savor", name: "CapOne Savor" }, { id: "cash", name: "Cash" }, { id: "apple", name: "Apple Cash" }, { id: "boa", name: "BofA Unlimited Cash" }];
  expect(matchCard("Savor", accounts, [])).toBe("savor");
  expect(matchCard("apple cash", accounts, [])).toBe("apple"); // the same name beats a shared word
  expect(matchCard("Unlimited Cash Rewards Visa", accounts, [])).toBe("boa");
  expect(matchCard("Platinum Debit", accounts, [])).toBeNull(); // no shared word: ask
  // A common word alone never picks an account, and a tie asks.
  const banks = [...accounts, { id: "north", name: "Northbank Checking" }, { id: "blue", name: "Harbor Blue" }, { id: "gold", name: "Harbor Gold" }];
  expect(["Apple Card", "Westbank Checking", "Cash Rewards Credit Card", "Harbor Debit"].map((c) => matchCard(c, banks, []))).toEqual([null, null, null, null]);
  expect(matchCard("Harbor Gold Debit", banks, [])).toBe("gold");
  expect(matchCard("Platinum Debit", accounts, [{ card: "platinum debit", accountId: "cash" }])).toBe("cash"); // remembered

  const parsed = parseEvent({ amount: "$4.75", merchant: "Corner Coffee", card: "Savor" });
  if (!parsed.ok) throw new Error(parsed.error);
  const rules = [{ match: "coffee", categoryId: "food", subcategoryId: null }];
  expect(toTransaction(parsed.event, "2026-12-24", rules)).toMatchObject({ type: "expense", amountCents: 475, categoryId: "food", needsReview: false });
  expect(toTransaction(parsed.event, "2026-12-24", [])).toMatchObject({ categoryId: null, needsReview: true });
  expect(toTransaction({ merchant: "Refund Corner Coffee", cents: -475 }, "2026-12-24", []).type).toBe("reimbursement");
  expect(toTransaction({ merchant: "Payroll", cents: -475 }, "2026-12-24", []).type).toBe("income");

  const first = { card: "Savor", merchant: "Corner Coffee", cents: 475, at: 0 };
  expect(isRetry({ ...first, card: "savor ", at: 60_000 }, [first])).toBe(true);
  expect(isRetry({ ...first, at: 61_000 }, [first])).toBe(false); // past a minute
  expect(isRetry({ ...first, at: 5 * 60_000 }, [first])).toBe(false); // a second coffee later is real
  expect(isRetry({ ...first, cents: 500, at: 1000 }, [first])).toBe(false);
  expect(parseEvent({ amount: "12,34", card: "Savor" })).toEqual({ ok: false, error: "bad_amount" });
});
