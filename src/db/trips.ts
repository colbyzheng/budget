import "server-only";
import { and, desc, eq, gte, ilike, inArray, isNull, lte, or, sql } from "drizzle-orm";
import { db } from ".";
import { moneyAccount, transaction, trip } from "./schema";

// Trips and chapters live in one table (kind). A transaction links to each through its own column.
export type GroupKind = "trip" | "chapter";
export const linkColumn = (kind: GroupKind) => (kind === "trip" ? transaction.tripId : transaction.chapterId);

/** What a transaction adds to a group's cost: expenses add, money back takes off (same rule as the dashboard). */
const spent = sql<number>`coalesce(sum(case ${transaction.type} when 'expense' then ${transaction.amountCents}
  when 'reimbursement' then -${transaction.amountCents} else 0 end), 0)::int`;
const earned = sql<number>`coalesce(sum(case ${transaction.type} when 'income' then ${transaction.amountCents} else 0 end), 0)::int`;

/** Every trip (or chapter), newest first, with what it cost, what came in, and how many transactions are linked. */
export async function listGroups(userId: string, kind: GroupKind) {
  return db.select({
      id: trip.id, kind: trip.kind, name: trip.name, startDate: trip.startDate, endDate: trip.endDate,
      spentCents: spent, earnedCents: earned, count: sql<number>`count(${transaction.id})::int`,
    })
    .from(trip)
    .leftJoin(transaction, eq(linkColumn(kind), trip.id))
    .where(and(eq(trip.userId, userId), eq(trip.kind, kind)))
    .groupBy(trip.id)
    .orderBy(desc(trip.startDate));
}
export type GroupSummary = Awaited<ReturnType<typeof listGroups>>[number];

export async function getGroup(userId: string, id: string, kind?: GroupKind) {
  const [row] = await db.select().from(trip)
    .where(and(eq(trip.userId, userId), eq(trip.id, id), kind ? eq(trip.kind, kind) : undefined));
  return row ?? null;
}

const txnFields = { id: transaction.id, date: transaction.date, description: transaction.description,
  type: transaction.type, amountCents: transaction.amountCents, account: moneyAccount.name };

/** Transactions in the group's dates (open chapters: up to today) not in any group of this kind yet: offered to link. */
export async function unlinkedDuring(userId: string, kind: GroupKind, from: string, to: string) {
  return db.select(txnFields)
    .from(transaction)
    .innerJoin(moneyAccount, eq(moneyAccount.id, transaction.accountId))
    .where(and(eq(transaction.userId, userId), isNull(linkColumn(kind)), gte(transaction.date, from), lte(transaction.date, to)))
    .orderBy(transaction.date)
    .limit(300);
}

/** Any transaction not in a group of this kind, by description or exact amount ("40" or "40.00"): for adding by hand. */
export async function searchUnlinked(userId: string, kind: GroupKind, q: string) {
  const cents = /^\d+(\.\d{1,2})?$/.test(q) ? Math.round(Number(q) * 100) : null;
  return db.select(txnFields)
    .from(transaction)
    .innerJoin(moneyAccount, eq(moneyAccount.id, transaction.accountId))
    .where(and(eq(transaction.userId, userId), isNull(linkColumn(kind)),
      or(ilike(transaction.description, `%${q.replace(/[\\%_]/g, "\\$&")}%`), cents ? eq(transaction.amountCents, cents) : undefined)))
    .orderBy(desc(transaction.date))
    .limit(30);
}

export async function insertGroup(userId: string, g: { kind: GroupKind; name: string; startDate: string; endDate: string | null }) {
  const [row] = await db.insert(trip).values({ ...g, userId }).returning({ id: trip.id });
  return row.id;
}

/** Deleting a group keeps its transactions; the foreign key unlinks them. */
export async function removeGroup(userId: string, id: string) {
  await db.delete(trip).where(and(eq(trip.userId, userId), eq(trip.id, id)));
}

/** Link (groupId) or unlink (null) these transactions. Only this user's rows; the group is checked by the caller. */
export async function setGroup(userId: string, kind: GroupKind, ids: string[], groupId: string | null) {
  await db.update(transaction).set({ [kind === "trip" ? "tripId" : "chapterId"]: groupId, updatedAt: new Date() })
    .where(and(eq(transaction.userId, userId), inArray(transaction.id, ids)));
}
