import { describe, expect, it } from "vitest";
import { parseTxnInput } from "./txn-input";

const expense = { type: "expense", date: "2026-12-04", amount: "60", accountId: "savor", categoryId: "food" };

describe("parseTxnInput", () => {
  it("accepts a valid expense with an owed share", () => {
    const r = parseTxnInput({ ...expense, owed: "20", owedBy: "Alex" });
    expect(r).toMatchObject({ ok: true, value: { amountCents: 6000, owedCents: 2000, toAccountId: null } });
  });
  it("rejects a field from another type instead of dropping it", () => {
    expect(parseTxnInput({ ...expense, toAccountId: "checking" })).toMatchObject({ ok: false });
  });
});
