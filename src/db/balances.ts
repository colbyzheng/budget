import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { db } from ".";
import { balanceSnapshot, moneyAccount, transaction } from "./schema";
import type { Account, BalanceTxn, Snapshot } from "@/lib/balances";

/** Everything the Balances page needs: open accounts, the balances you entered, and every transaction's money movement. */
export async function balanceData(userId: string) {
  const [accounts, snapshots, txns] = await Promise.all([
    db.select({ id: moneyAccount.id, name: moneyAccount.name, kind: moneyAccount.kind }).from(moneyAccount)
      .where(and(eq(moneyAccount.userId, userId), isNull(moneyAccount.archivedAt))).orderBy(moneyAccount.name),
    db.select({ accountId: balanceSnapshot.accountId, date: balanceSnapshot.date, balanceCents: balanceSnapshot.balanceCents })
      .from(balanceSnapshot).where(eq(balanceSnapshot.userId, userId)),
    db.select({ date: transaction.date, type: transaction.type, amountCents: transaction.amountCents,
        accountId: transaction.accountId, toAccountId: transaction.toAccountId })
      .from(transaction).where(eq(transaction.userId, userId)),
  ]);
  return { accounts: accounts as Account[], snapshots: snapshots as Snapshot[], txns: txns as BalanceTxn[] };
}

/** Enter an account's real balance on a date (replaces one already entered that day). */
export async function upsertSnapshot(userId: string, s: Snapshot) {
  await db.insert(balanceSnapshot).values({ ...s, userId })
    .onConflictDoUpdate({ target: [balanceSnapshot.accountId, balanceSnapshot.date], set: { balanceCents: s.balanceCents, updatedAt: new Date() } });
}

export async function ownsAccount(userId: string, id: string) {
  const [row] = await db.select({ id: moneyAccount.id }).from(moneyAccount).where(and(eq(moneyAccount.userId, userId), eq(moneyAccount.id, id)));
  return !!row;
}
