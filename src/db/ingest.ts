import "server-only";
import { and, desc, eq, gte, isNull, notInArray, sql } from "drizzle-orm";
import { db } from ".";
import { category, categoryRule, ingestCard, ingestEvent, ingestToken, moneyAccount, transaction } from "./schema";
import { cardKey, isRetry, matchCard, RETRY_MS, toTransaction, type IngestEvent } from "@/lib/ingest";
import type { Rule } from "@/lib/rules";
import { SAVING_KINDS } from "@/lib/txn-input";

// Auto-add (M12). Like every query here, each takes userId and only touches that user's rows.

export const EVENTS_PER_MINUTE = 30;
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Whose key this is, by its hash. */
export async function keyOwner(tokenHash: string) {
  const [row] = await db.select({ userId: ingestToken.userId, tokenHash: ingestToken.tokenHash })
    .from(ingestToken).where(eq(ingestToken.tokenHash, tokenHash));
  return row ?? null;
}

/** One key per user: making a new one replaces the old. */
export async function saveKey(userId: string, tokenHash: string, hint: string) {
  const values = { tokenHash, hint, createdAt: new Date(), lastEventAt: null };
  await db.insert(ingestToken).values({ userId, ...values }).onConflictDoUpdate({ target: ingestToken.userId, set: values });
}

export const deleteKey = (userId: string) => db.delete(ingestToken).where(eq(ingestToken.userId, userId));

/** Accounts a purchase can sit on: not archived, not savings or investing. */
export const spendAccounts = (userId: string, tx: Tx | typeof db = db) =>
  tx.select({ id: moneyAccount.id, name: moneyAccount.name }).from(moneyAccount)
    .where(and(eq(moneyAccount.userId, userId), isNull(moneyAccount.archivedAt), notInArray(moneyAccount.kind, [...SAVING_KINDS])))
    .orderBy(moneyAccount.name);

/** What turning an event into a transaction needs: those accounts, the saved card names, and the Rules. */
async function lookups(tx: Tx, userId: string) {
  // One after another: a transaction has one connection, and the Supabase pooler hangs on pipelined queries (src/db/index.ts).
  const accounts = await spendAccounts(userId, tx);
  const saved = await tx.select({ card: ingestCard.card, accountId: ingestCard.accountId }).from(ingestCard).where(eq(ingestCard.userId, userId));
  const rules = await tx.select({ match: categoryRule.match, categoryId: categoryRule.categoryId, subcategoryId: categoryRule.subcategoryId })
    .from(categoryRule).where(eq(categoryRule.userId, userId));
  return { accounts, saved, rules: rules satisfies Rule[] };
}

/** The event's transaction, counted like a manual add. Its id ties it to the event (and blocks a second insert). */
async function addTransaction(tx: Tx, userId: string, accountId: string, eventId: string, e: Pick<IngestEvent, "merchant" | "cents">, date: string, rules: Rule[]) {
  const t = toTransaction(e, date, rules);
  const [row] = await tx.insert(transaction).values({ ...t, userId, accountId, source: "sync", externalId: `ingest:${eventId}` })
    .returning({ id: transaction.id });
  return { id: row.id, needsReview: t.needsReview };
}

export type Recorded = "added" | "review" | "waiting" | "duplicate" | "limited";

/** One posted event, start to finish, under a per-user lock so two copies of the same tap can't both get in:
 *  repeat? → which account? → no match: keep it waiting; match: add the transaction. */
export async function recordEvent(userId: string, e: IngestEvent, date: string, now = new Date()): Promise<Recorded> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`);
    const recent = await tx.select({ card: ingestEvent.card, merchant: ingestEvent.merchant, cents: ingestEvent.cents, createdAt: ingestEvent.createdAt })
      .from(ingestEvent).where(and(eq(ingestEvent.userId, userId), gte(ingestEvent.createdAt, new Date(now.getTime() - RETRY_MS))));
    const seen = recent.map((r) => ({ ...r, at: r.createdAt.getTime() }));
    await tx.update(ingestToken).set({ lastEventAt: now }).where(eq(ingestToken.userId, userId));
    if (isRetry({ ...e, at: now.getTime() }, seen)) return "duplicate";
    if (seen.filter((r) => now.getTime() - r.at < 60_000).length >= EVENTS_PER_MINUTE) return "limited";

    const { accounts, saved, rules } = await lookups(tx, userId);
    const accountId = matchCard(e.card, accounts, saved);
    const id = crypto.randomUUID();
    const base = { id, userId, source: e.source, card: e.card, merchant: e.merchant, cents: e.cents, date, raw: e.raw, createdAt: now };
    if (!accountId) {
      await tx.insert(ingestEvent).values({ ...base, status: "waiting" });
      return "waiting";
    }
    const added = await addTransaction(tx, userId, accountId, id, e, date, rules);
    await tx.insert(ingestEvent).values({ ...base, status: "added", transactionId: added.id });
    return added.needsReview ? "review" : "added";
  });
}

/** Settings → Auto-add: the key (never the key itself), the card names still waiting for an account, and the remembered ones. */
export async function autoAddState(userId: string) {
  const [[key], cards, saved] = await Promise.all([
    db.select({ hint: ingestToken.hint, createdAt: ingestToken.createdAt, lastEventAt: ingestToken.lastEventAt })
      .from(ingestToken).where(eq(ingestToken.userId, userId)),
    db.select({ card: sql<string>`min(${ingestEvent.card})`, count: sql<number>`count(*)::int`, cents: sql<number>`sum(${ingestEvent.cents})::int` })
      .from(ingestEvent).where(and(eq(ingestEvent.userId, userId), eq(ingestEvent.status, "waiting")))
      .groupBy(sql`lower(${ingestEvent.card})`).orderBy(sql`min(${ingestEvent.createdAt})`),
    db.select({ card: ingestCard.card, accountId: ingestCard.accountId }).from(ingestCard).where(eq(ingestCard.userId, userId)).orderBy(ingestCard.card),
  ]);
  return { key: key ?? null, cards, saved };
}

/** Dismiss: drops the purchases waiting on a card (a test post, a card he doesn't track). Nothing was counted yet. */
export const dismissCard = (userId: string, card: string) =>
  db.delete(ingestEvent).where(and(eq(ingestEvent.userId, userId), eq(ingestEvent.status, "waiting"), sql`lower(${ingestEvent.card}) = ${cardKey(card)}`));

/** Forgets a remembered card → account answer. Its past purchases stay; the next tap matches by name or asks again. */
export const forgetCard = (userId: string, card: string) =>
  db.delete(ingestCard).where(and(eq(ingestCard.userId, userId), eq(ingestCard.card, cardKey(card))));

/** Colby says which account a card is: remember it, then add every purchase that was waiting on that card.
 *  Returns how many were added, or null if the account isn't his (or can't take purchases). */
export async function resolveCard(userId: string, card: string, accountId: string): Promise<number | null> {
  const key = cardKey(card);
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`);
    const { accounts, rules } = await lookups(tx, userId);
    if (!accounts.some((a) => a.id === accountId)) return null;
    const values = { accountId, updatedAt: new Date() };
    await tx.insert(ingestCard).values({ userId, card: key, ...values })
      .onConflictDoUpdate({ target: [ingestCard.userId, ingestCard.card], set: values });
    const waiting = await tx.select().from(ingestEvent)
      .where(and(eq(ingestEvent.userId, userId), eq(ingestEvent.status, "waiting"), sql`lower(${ingestEvent.card}) = ${key}`))
      .orderBy(ingestEvent.createdAt);
    for (const ev of waiting) {
      const added = await addTransaction(tx, userId, accountId, ev.id, ev, ev.date, rules);
      await tx.update(ingestEvent).set({ status: "added", transactionId: added.id }).where(eq(ingestEvent.id, ev.id));
    }
    return waiting.length;
  });
}

/** Home's Review list: auto-added rows no rule could categorize, newest first. */
export const reviewRows = (userId: string) =>
  db.select({ id: transaction.id, date: transaction.date, description: transaction.description, type: transaction.type,
      amountCents: transaction.amountCents, account: moneyAccount.name })
    .from(transaction).innerJoin(moneyAccount, eq(moneyAccount.id, transaction.accountId))
    .where(and(eq(transaction.userId, userId), eq(transaction.needsReview, true)))
    .orderBy(desc(transaction.date), desc(transaction.createdAt)).limit(50);
export type ReviewRow = Awaited<ReturnType<typeof reviewRows>>[number];

export const listCategories = (userId: string) =>
  db.select({ id: category.id, name: category.name }).from(category).where(eq(category.userId, userId)).orderBy(category.name);
