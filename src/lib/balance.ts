// Colby writes this. Balance from your side: cards come out negative (what you owe),
// so net worth = sum of all account balances.
export type BalanceTxn = {
  type: "expense" | "income" | "transfer" | "reimbursement";
  amountCents: number; // always > 0
  accountId: string; // money leaves (expense/transfer) or arrives (income/reimbursement)
  toAccountId: string | null; // transfers only: where the money arrives
};

export function accountBalance(accountId: string, txns: BalanceTxn[], startCents = 0): number {
  throw new Error("TODO(Colby)");
}
