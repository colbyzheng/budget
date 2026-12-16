import "server-only";
import { and, desc, eq, gte, inArray, isNull, lte, sql } from "drizzle-orm";
import { db } from ".";
import { moneyAccount, transaction, trip } from "./schema";

/** What a transaction adds to a trip's cost: expenses add, money back takes off (same rule as the dashboard). */
const spent = sql<number>`coalesce(sum(case ${transaction.type} when 'expense' then ${transaction.amountCents}
  when 'reimbursement' then -${transaction.amountCents} else 0 end), 0)::int`;

/** Every trip, newest first, with what it cost and how many transactions are linked. */
export async function listTrips(userId: string) {
  return db.select({
      id: trip.id, name: trip.name, startDate: trip.startDate, endDate: trip.endDate,
      spentCents: spent, count: sql<number>`count(${transaction.id})::int`,
    })
    .from(trip)
    .leftJoin(transaction, eq(transaction.tripId, trip.id))
    .where(eq(trip.userId, userId))
    .groupBy(trip.id)
    .orderBy(desc(trip.startDate));
}
export type TripSummary = Awaited<ReturnType<typeof listTrips>>[number];

export async function getTrip(userId: string, id: string) {
  const [row] = await db.select().from(trip).where(and(eq(trip.userId, userId), eq(trip.id, id)));
  return row ?? null;
}

/** Transactions in the trip's dates that aren't on any trip yet: the ones to offer linking. */
export async function unlinkedDuring(userId: string, from: string, to: string) {
  return db.select({ id: transaction.id, date: transaction.date, description: transaction.description,
      type: transaction.type, amountCents: transaction.amountCents, account: moneyAccount.name })
    .from(transaction)
    .innerJoin(moneyAccount, eq(moneyAccount.id, transaction.accountId))
    .where(and(eq(transaction.userId, userId), isNull(transaction.tripId), gte(transaction.date, from), lte(transaction.date, to)))
    .orderBy(transaction.date);
}

export async function insertTrip(userId: string, t: { name: string; startDate: string; endDate: string }) {
  const [row] = await db.insert(trip).values({ ...t, userId }).returning({ id: trip.id });
  return row.id;
}

/** Deleting a trip keeps its transactions; the foreign key unlinks them. */
export async function removeTrip(userId: string, id: string) {
  await db.delete(trip).where(and(eq(trip.userId, userId), eq(trip.id, id)));
}

/** Link (tripId) or unlink (null) these transactions. Only this user's rows; the trip is checked by the caller. */
export async function setTrip(userId: string, ids: string[], tripId: string | null) {
  await db.update(transaction).set({ tripId, updatedAt: new Date() })
    .where(and(eq(transaction.userId, userId), inArray(transaction.id, ids)));
}
