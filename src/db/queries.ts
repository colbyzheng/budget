import "server-only";
import { and, desc, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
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
  table: typeof moneyAccount | typeof category | typeof subcategory,
  userId: string,
  ids: string[],
) {
  const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(table)
    .where(and(eq(table.userId, userId), inArray(table.id, ids)));
  return r.n;
}

/** True only if every id the form sent belongs to this user (blocks linking to someone else's rows). */
export async function ownsRefs(userId: string, t: TxnInput): Promise<boolean> {
  const ids = (...xs: (string | null)[]) => [...new Set(xs.filter((x): x is string => !!x))];
  const checks: [Parameters<typeof countOwned>[0], string[]][] = [
    [moneyAccount, ids(t.accountId, t.toAccountId)],
    [category, ids(t.categoryId)],
    [subcategory, ids(t.subcategoryId)],
  ];
  const counts = await Promise.all(
    checks.map(([table, list]) => (list.length ? countOwned(table, userId, list) : 0)),
  );
  if (counts.some((n, i) => n !== checks[i][1].length)) return false;
  if (!t.reimbursesId) return true;
  // The parent must be this user's *expense*.
  const [parent] = await db.select({ n: sql<number>`count(*)::int` }).from(transaction)
    .where(and(eq(transaction.userId, userId), eq(transaction.id, t.reimbursesId), eq(transaction.type, "expense")));
  return parent.n === 1;
}

export async function insertTransaction(userId: string, t: TxnInput) {
  await db.insert(transaction).values({ ...t, userId, source: "manual" });
}
