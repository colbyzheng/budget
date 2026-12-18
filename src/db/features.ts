import "server-only";
import { createHash } from "node:crypto";
import { and, desc, eq, gte, ilike, inArray, isNotNull, lte, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from ".";
import { category, categoryRule, moneyAccount, subscriptionPin, transaction, txnGroup } from "./schema";
import { accountBalance } from "@/lib/balance";
import type { AppRow } from "@/lib/bank-import";
import type { Rule } from "@/lib/rules";
import type { Charge, Pin } from "@/lib/subscriptions";
import type { TxnType } from "@/lib/txn-input";

// Queries for the Dec 18 features: settle up, rules, subscriptions, bank import, ⌘K search.
// Like every query here, each takes userId and only touches that user's rows.

/** Settle up's "mark settled" (and its Undo): stop chasing what's left on this expense. */
export async function setSettled(userId: string, id: string, settled: boolean) {
  const r = await db.update(transaction).set({ settledAt: settled ? new Date() : null, updatedAt: new Date() })
    .where(and(eq(transaction.userId, userId), eq(transaction.id, id))).returning({ id: transaction.id });
  return r.length === 1;
}

/** Settle up's history: every payback linked to an expense, with that expense, newest payback first. */
export async function paidBack(userId: string) {
  const parent = alias(transaction, "parent"); // the expense it pays back: the same table, joined to itself
  return db.select({ id: transaction.id, date: transaction.date, description: transaction.description, cents: transaction.amountCents,
      expenseId: parent.id, expense: parent.description, owedBy: parent.owedBy, expenseDate: parent.date, owedCents: parent.owedCents })
    .from(transaction)
    .innerJoin(parent, eq(parent.id, transaction.reimbursesId))
    .where(and(eq(transaction.userId, userId), eq(parent.userId, userId), isNotNull(transaction.reimbursesId)))
    .orderBy(desc(transaction.date), desc(transaction.createdAt));
}

export const listRules = (userId: string) =>
  db.select({ id: categoryRule.id, match: categoryRule.match, categoryId: categoryRule.categoryId, subcategoryId: categoryRule.subcategoryId, category: category.name })
    .from(categoryRule).innerJoin(category, eq(category.id, categoryRule.categoryId))
    .where(eq(categoryRule.userId, userId)).orderBy(categoryRule.match) as Promise<(Rule & { id: string; category: string })[]>;

export async function addRule(userId: string, match: string, categoryId: string) {
  const [own] = await db.select({ id: category.id }).from(category).where(and(eq(category.userId, userId), eq(category.id, categoryId)));
  if (!own) return false;
  await db.insert(categoryRule).values({ userId, match, categoryId })
    .onConflictDoNothing(); // the same word twice: keep the first
  return true;
}

/** Rules' live preview (read-only): how many of your transactions contain the word (any case, like ruleFor), and the newest few. */
export async function ruleMatches(userId: string, match: string) {
  const where = and(eq(transaction.userId, userId), ilike(transaction.description, `%${match.replace(/[\\%_]/g, "\\$&")}%`));
  const [[{ count }], rows] = await Promise.all([
    db.select({ count: sql<number>`count(*)::int` }).from(transaction).where(where),
    db.select({ id: transaction.id, date: transaction.date, description: transaction.description, cents: transaction.amountCents, type: transaction.type, category: category.name })
      .from(transaction).leftJoin(category, eq(category.id, transaction.categoryId))
      .where(where).orderBy(desc(transaction.date)).limit(6),
  ]);
  return { count, rows };
}

export const removeRule = (userId: string, id: string) =>
  db.delete(categoryRule).where(and(eq(categoryRule.userId, userId), eq(categoryRule.id, id)));

/** Every expense in the last 13 months (enough to see a yearly pattern start), and your pins. */
export async function subscriptionData(userId: string, since: string) {
  const [charges, pins] = await Promise.all([
    db.select({ date: transaction.date, description: transaction.description, cents: transaction.amountCents }).from(transaction)
      .where(and(eq(transaction.userId, userId), eq(transaction.type, "expense"), gte(transaction.date, since))),
    db.select({ key: subscriptionPin.key, keep: subscriptionPin.keep }).from(subscriptionPin).where(eq(subscriptionPin.userId, userId)),
  ]);
  return { charges: charges as Charge[], pins: pins as Pin[] };
}

/** Pin a subscription on (keep), off (not keep), or back to automatic (null). */
export async function setPin(userId: string, key: string, keep: boolean | null) {
  if (keep == null) return db.delete(subscriptionPin).where(and(eq(subscriptionPin.userId, userId), eq(subscriptionPin.key, key)));
  return db.insert(subscriptionPin).values({ userId, key, keep })
    .onConflictDoUpdate({ target: [subscriptionPin.userId, subscriptionPin.key], set: { keep, updatedAt: new Date() } });
}

/** What the app already has on one account between two dates, signed from the account's side (for matching). */
export async function appRowsFor(userId: string, accountId: string, from: string, to: string): Promise<AppRow[]> {
  const rows = await db.select({ id: transaction.id, date: transaction.date, type: transaction.type, amountCents: transaction.amountCents,
      accountId: transaction.accountId, toAccountId: transaction.toAccountId })
    .from(transaction)
    .where(and(eq(transaction.userId, userId), gte(transaction.date, from), lte(transaction.date, to),
      or(eq(transaction.accountId, accountId), eq(transaction.toAccountId, accountId))));
  return rows.map((r) => ({ id: r.id, date: r.date, cents: accountBalance(accountId, [r], 0) }));
}

export async function ownsAccountAndCategories(userId: string, accountId: string, categoryIds: string[]) {
  const [acct] = await db.select({ id: moneyAccount.id }).from(moneyAccount).where(and(eq(moneyAccount.userId, userId), eq(moneyAccount.id, accountId)));
  if (!acct) return false;
  const ids = [...new Set(categoryIds)];
  if (!ids.length) return true;
  const found = await db.select({ id: category.id }).from(category).where(and(eq(category.userId, userId), inArray(category.id, ids)));
  return found.length === ids.length;
}

export type ImportRow = { date: string; description: string; amountCents: number; type: Extract<TxnType, "expense" | "income" | "reimbursement">; categoryId: string | null };

/** Adds the chosen bank rows as imported transactions. The id hashes the bank's own values (plus which
 *  repeat it is that day), so importing the same file twice can't add a row twice. */
export async function insertImported(userId: string, accountId: string, rows: ImportRow[]) {
  const seen = new Map<string, number>();
  const values = rows.map((r) => {
    const base = `${accountId}|${r.date}|${r.amountCents}|${r.type}|${r.description}`;
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return { userId, accountId, date: r.date, amountCents: r.amountCents, type: r.type, description: r.description,
      categoryId: r.categoryId, source: "import" as const, externalId: `csv:${createHash("sha256").update(`${base}|${n}`).digest("hex").slice(0, 32)}` };
  });
  if (!values.length) return 0;
  const added = await db.insert(transaction).values(values).onConflictDoNothing().returning({ id: transaction.id });
  return added.length;
}

/** ⌘K: transactions whose description matches, newest first, plus events and chapters by name. */
export async function searchEverything(userId: string, q: string) {
  const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
  const [txns, groups] = await Promise.all([
    db.select({ id: transaction.id, date: transaction.date, description: transaction.description, amountCents: transaction.amountCents, type: transaction.type })
      .from(transaction).where(and(eq(transaction.userId, userId), ilike(transaction.description, like)))
      .orderBy(desc(transaction.date)).limit(8),
    db.select({ id: txnGroup.id, name: txnGroup.name, kind: txnGroup.kind }).from(txnGroup)
      .where(and(eq(txnGroup.userId, userId), ilike(txnGroup.name, like))).limit(5),
  ]);
  return { txns, groups };
}

/** Year in review: income received in the year (spending comes from spendingSums). */
export async function yearIncome(userId: string, year: string) {
  const rows = await db.select({ cents: transaction.amountCents }).from(transaction)
    .where(and(eq(transaction.userId, userId), eq(transaction.type, "income"), gte(transaction.date, `${year}-01-01`), lte(transaction.date, `${year}-12-31`)));
  return rows.reduce((t, r) => t + r.cents, 0);
}

/** Year in review: the biggest purchases and how many transactions the year had. */
export async function yearHighlights(userId: string, year: string) {
  const inYear = and(eq(transaction.userId, userId), gte(transaction.date, `${year}-01-01`), lte(transaction.date, `${year}-12-31`));
  const [biggest, all] = await Promise.all([
    db.select({ id: transaction.id, date: transaction.date, description: transaction.description, amountCents: transaction.amountCents, category: category.name })
      .from(transaction).leftJoin(category, eq(category.id, transaction.categoryId))
      .where(and(inYear, eq(transaction.type, "expense"))).orderBy(desc(transaction.amountCents)).limit(5),
    db.select({ id: transaction.id }).from(transaction).where(inYear),
  ]);
  return { biggest, count: all.length };
}
