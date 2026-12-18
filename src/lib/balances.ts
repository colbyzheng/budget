// Balances (Colby, Dec 17: "follow the spreadsheet"). Each account starts from its latest balance you entered
// (a snapshot), then Colby's accountBalance (balance.ts) adds every transaction after that date.
// Credit cards go below $0, which is what you owe. Net worth = everything added up.
// Accounts group by what the money is (Monarch / Empower): spendable cash, cards you owe on, money put away.

import { accountBalance, type BalanceTxn as Txn } from "./balance";

export type AccountKind = "credit" | "checking" | "cash" | "wallet" | "prepaid" | "savings" | "investment" | "legacy";
export type BalanceTxn = Txn & { date: string };
export type Snapshot = { accountId: string; date: string; balanceCents: number };
export type Account = { id: string; name: string; kind: AccountKind };

export const BUCKETS = { cash: "Cash", credit: "Credit cards", saved: "Savings & investing" } as const;
export type Bucket = keyof typeof BUCKETS;
export const bucketOf = (kind: AccountKind): Bucket =>
  kind === "credit" || kind === "legacy" ? "credit" : kind === "savings" || kind === "investment" ? "saved" : "cash";

/** Each account's balance at the end of `on`: its latest snapshot up to then, plus what happened after it.
 *  Credit snapshots are typed as what you owe (positive), so they count as negative. */
export function balancesOn(accounts: Account[], snapshots: Snapshot[], txns: BalanceTxn[], on: string): Map<string, number> {
  const out = new Map<string, number>();
  for (const a of accounts) {
    const snap = snapshots.filter((s) => s.accountId === a.id && s.date <= on).sort((x, y) => x.date.localeCompare(y.date)).at(-1);
    const start = snap ? (a.kind === "credit" ? -snap.balanceCents : snap.balanceCents) : 0;
    out.set(a.id, accountBalance(a.id, txns.filter((t) => (!snap || t.date > snap.date) && t.date <= on), start));
  }
  return out;
}
