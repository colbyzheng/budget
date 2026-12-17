// Balances (Colby, Dec 17: "follow the spreadsheet"). Each account starts from its latest balance you entered
// (a snapshot), then Colby's accountBalance (balance.ts) adds every transaction after that date.
// Credit cards go below $0, which is what you owe. Net worth = everything added up.
// The sheet's Card / Cash / Other columns are the buckets below, so the totals can be checked against it.

import { accountBalance, type BalanceTxn as Txn } from "./balance";

export type AccountKind = "credit" | "checking" | "cash" | "wallet" | "prepaid" | "savings" | "investment" | "legacy";
export type BalanceTxn = Txn & { date: string };
export type Snapshot = { accountId: string; date: string; balanceCents: number };
export type Account = { id: string; name: string; kind: AccountKind };

export const BUCKETS = { card: "Bank & cards", cash: "Cash", other: "Prepaid", saved: "Savings & investing" } as const;
export type Bucket = keyof typeof BUCKETS;
export const bucketOf = (kind: AccountKind): Bucket =>
  kind === "cash" ? "cash" : kind === "prepaid" ? "other" : kind === "savings" || kind === "investment" ? "saved" : "card";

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
