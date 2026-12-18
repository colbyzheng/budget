import "server-only";
import { and, desc, eq, gte, ilike, inArray, isNull, lte, ne, or, sql } from "drizzle-orm";
import { db } from ".";
import { moneyAccount, transaction, txnGroup } from "./schema";

// Events and chapters live in one table (kind). A transaction links to each through its own column.
export type GroupKind = "event" | "chapter";
export const linkColumn = (kind: GroupKind) => (kind === "event" ? transaction.eventId : transaction.chapterId);

/** What a transaction adds to a group's cost: expenses add, money back takes off (same rule as the dashboard). */
const spent = sql<number>`coalesce(sum(case ${transaction.type} when 'expense' then ${transaction.amountCents}
  when 'reimbursement' then -${transaction.amountCents} else 0 end), 0)::int`;
/** The same, for only what's dated from the start on: a purchase made before (a flight booked early) counts in the
 *  total but isn't spread across the days (Colby, Dec 18). */
const spentDuring = sql<number>`coalesce(sum(case when ${transaction.date} < ${txnGroup.startDate} then 0
  when ${transaction.type} = 'expense' then ${transaction.amountCents}
  when ${transaction.type} = 'reimbursement' then -${transaction.amountCents} else 0 end), 0)::int`;
const earned = sql<number>`coalesce(sum(case ${transaction.type} when 'income' then ${transaction.amountCents} else 0 end), 0)::int`;

/** Every event (or chapter), newest first, with what it cost, what came in, and how many transactions are linked. */
export async function listGroups(userId: string, kind: GroupKind) {
  return db.select({
      id: txnGroup.id, kind: txnGroup.kind, name: txnGroup.name, startDate: txnGroup.startDate, endDate: txnGroup.endDate,
      spentCents: spent, duringCents: spentDuring, earnedCents: earned, count: sql<number>`count(${transaction.id})::int`,
    })
    .from(txnGroup)
    .leftJoin(transaction, eq(linkColumn(kind), txnGroup.id))
    .where(and(eq(txnGroup.userId, userId), eq(txnGroup.kind, kind)))
    .groupBy(txnGroup.id)
    .orderBy(desc(txnGroup.startDate));
}
export type GroupSummary = Awaited<ReturnType<typeof listGroups>>[number];

export async function getGroup(userId: string, id: string, kind?: GroupKind) {
  const [row] = await db.select().from(txnGroup)
    .where(and(eq(txnGroup.userId, userId), eq(txnGroup.id, id), kind ? eq(txnGroup.kind, kind) : undefined));
  return row ?? null;
}

const txnFields = { id: transaction.id, date: transaction.date, description: transaction.description,
  type: transaction.type, amountCents: transaction.amountCents, account: moneyAccount.name };

/** Transactions in the group's dates (open chapters: up to today) not in any group of this kind yet: offered to link.
 *  Transfers (card payoffs, investing) stay out: they're never part of what something cost. */
export async function unlinkedDuring(userId: string, kind: GroupKind, from: string, to: string) {
  return db.select(txnFields)
    .from(transaction)
    .innerJoin(moneyAccount, eq(moneyAccount.id, transaction.accountId))
    .where(and(eq(transaction.userId, userId), isNull(linkColumn(kind)), ne(transaction.type, "transfer"), gte(transaction.date, from), lte(transaction.date, to)))
    .orderBy(transaction.date)
    .limit(300);
}

/** Any transaction not in a group of this kind, by description or exact amount ("40" or "40.00"): for adding by hand.
 *  An empty search gives the newest ones (the list that's open before you type). */
export async function searchUnlinked(userId: string, kind: GroupKind, q: string) {
  const cents = /^\d+(\.\d{1,2})?$/.test(q) ? Math.round(Number(q) * 100) : null;
  return db.select(txnFields)
    .from(transaction)
    .innerJoin(moneyAccount, eq(moneyAccount.id, transaction.accountId))
    .where(and(eq(transaction.userId, userId), isNull(linkColumn(kind)),
      q ? or(ilike(transaction.description, `%${q.replace(/[\\%_]/g, "\\$&")}%`), cents ? eq(transaction.amountCents, cents) : undefined) : undefined))
    .orderBy(desc(transaction.date), desc(transaction.createdAt))
    .limit(q ? 30 : 60);
}

export async function insertGroup(userId: string, g: { kind: GroupKind; name: string; startDate: string; endDate: string | null }) {
  const [row] = await db.insert(txnGroup).values({ ...g, userId }).returning({ id: txnGroup.id });
  return row.id;
}

/** Deleting a group keeps its transactions; the foreign key unlinks them. */
export async function removeGroup(userId: string, id: string) {
  await db.delete(txnGroup).where(and(eq(txnGroup.userId, userId), eq(txnGroup.id, id)));
}

/** Link (groupId) or unlink (null) these transactions. Only this user's rows; the group is checked by the caller. */
export async function setGroup(userId: string, kind: GroupKind, ids: string[], groupId: string | null) {
  await db.update(transaction).set({ [kind === "event" ? "eventId" : "chapterId"]: groupId, updatedAt: new Date() })
    .where(and(eq(transaction.userId, userId), inArray(transaction.id, ids)));
}
