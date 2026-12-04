import "server-only";
import { and, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from ".";
import { category, moneyAccount, subcategory, transaction } from "./schema";
import type { OwedExpense } from "@/lib/parents";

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
