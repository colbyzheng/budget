import { describe, expect, it } from "vitest";
import { parseTxnInput, toFields } from "./txn-input";

const expense = { type: "expense", date: "2026-12-04", amount: "60", accountId: "savor", categoryId: "food" };

describe("parseTxnInput", () => {
  it("accepts a valid expense with an owed share", () => {
    const r = parseTxnInput({ ...expense, owed: "25", owedBy: "Alex", people: "3" });
    expect(r).toMatchObject({ ok: true, value: { amountCents: 6000, owedCents: 2500, splitPeople: 3, toAccountId: null } });
    // A saved row turned back into form fields parses to the same row (the table's edit path relies on this).
    if (r.ok) expect(parseTxnInput(toFields(r.value))).toEqual(r);
  });
  it("rejects a field from another type instead of dropping it", () => {
    expect(parseTxnInput({ ...expense, toAccountId: "checking" })).toMatchObject({ ok: false });
  });
});
