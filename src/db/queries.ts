import "server-only";
import { and, desc, eq, inArray, isNotNull, isNull, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from ".";
import { category, moneyAccount, subcategory, transaction } from "./schema";
import type { OwedExpense } from "@/lib/parents";
import type { TxnInput } from "@/lib/txn-input";

// Every query takes userId and filters by it (no RLS policies; see SPEC "Users and access").

/** Everything the entry form's dropdowns need, loaded in parallel. */
export async function getEntryOptions(userId: string) {
  const reimb = alias(transaction, "reimb"); // the same table, joined to itself
  const [accounts, categories, subcategories, owed] = await Promise.all([
    db.select({ id: moneyAccount.id, name: moneyAccount.name })
      .from(moneyAccount)
      .where(and(eq(moneyAccount.userId, userId), isNull(moneyAccount.archivedAt)))
      .orderBy(moneyAccount.name),
    db.select({ id: category.id, name: category.name })
      .from(category)
      .where(eq(category.userId, userId))
      .orderBy(category.name),
    db.select({ id: subcategory.id, name: subcategory.name, categoryId: subcategory.categoryId })
      .from(subcategory)
      .where(eq(subcategory.userId, userId))
      .orderBy(subcategory.name),
    // Each owed expense + the sum of reimbursements already linked to it.
    db.select({
        id: transaction.id,
        date: transaction.date,
        description: transaction.description,
        owedBy: transaction.owedBy,
        owedCents: sql<number>`${transaction.owedCents}`,
        reimbursedCents: sql<number>`coalesce(sum(${reimb.amountCents}), 0)::int`,
      })
      .from(transaction)
      .leftJoin(reimb, eq(reimb.reimbursesId, transaction.id))
      .where(and(eq(transaction.userId, userId), isNotNull(transaction.owedCents)))
      .groupBy(transaction.id),
  ]);
  return { accounts, categories, subcategories, owed: owed satisfies OwedExpense[] };
}

/** Newest transactions with account/category names, for the "Recent" list. */
export async function recentTransactions(userId: string, limit = 25) {
  const to = alias(moneyAccount, "to_account"); // accounts joined twice: From and To
  return db
    .select({
      id: transaction.id,
      date: transaction.date,
      type: transaction.type,
      amountCents: transaction.amountCents,
      description: transaction.description,
      account: moneyAccount.name,
      toAccount: to.name,
      category: category.name,
    })
    .from(transaction)
    .innerJoin(moneyAccount, eq(moneyAccount.id, transaction.accountId))
    .leftJoin(to, eq(to.id, transaction.toAccountId))
    .leftJoin(category, eq(category.id, transaction.categoryId))
    .where(eq(transaction.userId, userId))
    .orderBy(desc(transaction.date), desc(transaction.createdAt))
    .limit(limit);
}

/** How many of these ids exist in `table` AND belong to this user. */
async function countOwned(
  table: typeof moneyAccount | typeof category | typeof subcategory | typeof transaction,
  userId: string,
  ids: string[],
  extra?: SQL,
) {
  const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(table)
    .where(and(eq(table.userId, userId), inArray(table.id, ids), extra));
  return r.n;
}

/** True only if every id the form sent belongs to this user (blocks linking to someone else's rows). */
export async function ownsRefs(userId: string, t: TxnInput): Promise<boolean> {
  const accountIds = [...new Set([t.accountId, t.toAccountId].filter((x): x is string => !!x))];
  const one = (n: number) => n === 1;
  const checks: Promise<boolean>[] = [
    countOwned(moneyAccount, userId, accountIds).then((n) => n === accountIds.length),
  ];
  if (t.categoryId) checks.push(countOwned(category, userId, [t.categoryId]).then(one));
  if (t.subcategoryId) // must also belong to the chosen category (no Boba under Transport)
    checks.push(countOwned(subcategory, userId, [t.subcategoryId], eq(subcategory.categoryId, t.categoryId ?? "")).then(one));
  if (t.reimbursesId) // parent must be this user's expense that someone owes on
    checks.push(countOwned(transaction, userId, [t.reimbursesId], and(eq(transaction.type, "expense"), isNotNull(transaction.owedCents))).then(one));
  return (await Promise.all(checks)).every(Boolean);
}

export async function insertTransaction(userId: string, t: TxnInput) {
  await db.insert(transaction).values({ ...t, userId, source: "manual" });
  return true;
}

/** Overwrite one of this user's transactions. False if it isn't theirs.
 *  If it stops being an expense, reimbursements pointing at it are unlinked (Colby, Dec 4). */
export async function updateTransaction(userId: string, id: string, t: TxnInput) {
  const mine = and(eq(transaction.userId, userId), eq(transaction.id, id));
  return db.transaction(async (tx) => {
    const updated = await tx.update(transaction).set({ ...t, updatedAt: new Date() }).where(mine).returning({ id: transaction.id });
    if (!updated.length) return false;
    if (t.type !== "expense")
      await tx.update(transaction).set({ reimbursesId: null })
        .where(and(eq(transaction.userId, userId), eq(transaction.reimbursesId, id)));
    return true;
  });
}
