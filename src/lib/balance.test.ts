import { describe, expect, it } from "vitest";
import { accountBalance, type BalanceTxn } from "./balance";

describe("accountBalance", () => {
  it("card payoff via transfer brings the card to zero", () => {
    const txns: BalanceTxn[] = [
      { type: "expense", amountCents: 4000, accountId: "savor", toAccountId: null },
      { type: "transfer", amountCents: 4000, accountId: "checking", toAccountId: "savor" },
    ];
    expect(accountBalance("savor", txns)).toBe(0);
    expect(accountBalance("checking", txns)).toBe(-4000);
  });

  it("reimbursement lands in its own account, not the card", () => {
    const txns: BalanceTxn[] = [
      { type: "expense", amountCents: 3000, accountId: "savor", toAccountId: null },
      { type: "reimbursement", amountCents: 1000, accountId: "apple-cash", toAccountId: null },
    ];
    expect(accountBalance("savor", txns)).toBe(-3000);
    expect(accountBalance("apple-cash", txns, 500)).toBe(1500);
  });

  it("transfer to the same account leaves the balance unchanged", () => {
    const txns: BalanceTxn[] = [
      { type: "transfer", amountCents: 2500, accountId: "checking", toAccountId: "checking" },
    ];
    expect(accountBalance("checking", txns, 1000)).toBe(1000);
  });
});
