import { expect, test } from "vitest";
import { balancesOn, type Account } from "./balances";

test("a balance starts at its snapshot and only counts transactions after it; transfers move money between accounts", () => {
  const accounts: Account[] = [{ id: "chk", name: "Checking", kind: "checking" }, { id: "card", name: "Card", kind: "credit" }];
  const b = balancesOn(accounts, [{ accountId: "chk", date: "2026-03-31", balanceCents: 10000 }], [
    { date: "2026-03-30", type: "expense", amountCents: 999, accountId: "chk", toAccountId: null }, // before the snapshot: already in it
    { date: "2026-04-02", type: "expense", amountCents: 3000, accountId: "card", toAccountId: null },
    { date: "2026-04-05", type: "transfer", amountCents: 3000, accountId: "chk", toAccountId: "card" }, // paying the card
    { date: "2026-04-06", type: "income", amountCents: 500, accountId: "chk", toAccountId: null },
  ], "2026-04-30");
  expect(b.get("chk")).toBe(10000 - 3000 + 500);
  expect(b.get("card")).toBe(0);
});
