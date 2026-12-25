import "server-only";
import { cache } from "react";
import { and, desc, eq, gte, ilike, inArray, isNotNull, isNull, lt, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from ".";
import { category, moneyAccount, subcategory, transaction, txnGroup } from "./schema";
import type { OwedExpense } from "@/lib/parents";
import type { PastEntry } from "@/lib/suggest";
import type { SpendingSum } from "@/lib/spending";
import { SAVING_KINDS, type TxnInput } from "@/lib/txn-input";
import { bulkConflicts, type BulkPatch } from "@/lib/bulk";
import { monthRange, UNCATEGORIZED, type Filters } from "@/lib/filters";
import { linkColumn, type GroupKind } from "./groups";

// Every query takes userId and filters by it (no RLS policies; see SPEC "Users and access").

/** Each owed expense not marked settled + the sum of reimbursements already linked to it
 *  (the form's "Pays back" list and Settle up). */
export function owedExpenses(userId: string) {
  const reimb = alias(transaction, "reimb"); // the same table, joined to itself
  return db.select({
      id: transaction.id,
      date: transaction.date,
      description: transaction.description,
      owedBy: transaction.owedBy,
      amountCents: transaction.amountCents,
      owedCents: sql<number>`${transaction.owedCents}`,
      reimbursedCents: sql<number>`coalesce(sum(${reimb.amountCents}), 0)::int`,
    })
    .from(transaction)
    .leftJoin(reimb, eq(reimb.reimbursesId, transaction.id))
    .where(and(eq(transaction.userId, userId), isNotNull(transaction.owedCents), isNull(transaction.settledAt)))
    .groupBy(transaction.id);
}

/** Everything the entry form's dropdowns need, loaded in parallel. */
// cache(): the layout (Add panel) and /transactions both ask for this; one DB trip per request.
export const getEntryOptions = cache(async (userId: string) => {
  const lowerDesc = sql`lower(${transaction.description})`;
  const [accounts, categories, subcategories, owed, history, groups, latest] = await Promise.all([
    db.select({ id: moneyAccount.id, name: moneyAccount.name, kind: moneyAccount.kind })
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
    owedExpenses(userId),
    // For auto-suggest: each (type, description) once, at its newest use.
    db.selectDistinctOn([transaction.type, lowerDesc], {
        type: transaction.type,
        description: transaction.description,
        categoryId: sql<string>`${transaction.categoryId}`,
        subcategoryId: transaction.subcategoryId,
        date: transaction.date,
      })
      .from(transaction)
      .where(and(eq(transaction.userId, userId), isNotNull(transaction.categoryId), sql`${transaction.description} <> ''`))
      .orderBy(transaction.type, lowerDesc, desc(transaction.date), desc(transaction.createdAt)),
    db.select({ id: txnGroup.id, kind: txnGroup.kind, name: txnGroup.name, startDate: txnGroup.startDate, endDate: txnGroup.endDate })
      .from(txnGroup)
      .where(eq(txnGroup.userId, userId))
      .orderBy(desc(txnGroup.startDate)),
    // For the Add panel's "Recent" list: newest rows, deduped below so each purchase shows once.
    db.select({
        id: transaction.id, type: transaction.type, date: transaction.date, amountCents: transaction.amountCents,
        description: transaction.description, accountId: transaction.accountId, toAccountId: transaction.toAccountId,
        categoryId: transaction.categoryId, subcategoryId: transaction.subcategoryId,
      })
      .from(transaction)
      .where(and(eq(transaction.userId, userId), sql`${transaction.description} <> ''`))
      .orderBy(desc(transaction.date), desc(transaction.createdAt))
      .limit(150),
  ]);
  const seen = new Set<string>();
  const recent = latest.filter((r) => { const k = `${r.type}:${r.description.trim().toLowerCase()}`; return !seen.has(k) && seen.add(k); }).slice(0, 40);
  return { accounts, categories, subcategories, owed: owed satisfies OwedExpense[], history: history satisfies PastEntry[], recent,
    events: groups.filter((g) => g.kind === "event"), chapters: groups.filter((g) => g.kind === "chapter") };
});

/** Turns table filters into SQL conditions (all must match). */
function filterWhere(userId: string, f: Filters) {
  const range = f.month ? monthRange(f.month) : null;
  const when = (on: unknown, cond: () => SQL | undefined) => (on ? cond() : undefined);
  return and(
    eq(transaction.userId, userId),
    when(range, () => gte(transaction.date, range![0])),
    when(range, () => lt(transaction.date, range![1])),
    when(f.accountId, () => or(eq(transaction.accountId, f.accountId!), eq(transaction.toAccountId, f.accountId!))),
    when(f.categoryId, () => f.categoryId === UNCATEGORIZED.id ? isNull(transaction.categoryId) : eq(transaction.categoryId, f.categoryId!)),
    when(f.subcategoryId, () => eq(transaction.subcategoryId, f.subcategoryId!)),
    when(f.type, () => eq(transaction.type, f.type!)),
    // Tabs: In is income and paybacks (anything that brings money to you).
    when(f.flow, () => inArray(transaction.type, f.flow === "out" ? ["expense"] : f.flow === "in" ? ["income", "reimbursement"] : ["transfer"])),
    // Escape % and _ so they match literally, not as wildcards.
    when(f.eventId, () => eq(transaction.eventId, f.eventId!)),
    when(f.chapterId, () => eq(transaction.chapterId, f.chapterId!)),
    when(f.q, () => ilike(transaction.description, `%${f.q!.replace(/[\\%_]/g, "\\$&")}%`)),
  );
}

/** Newest matching transactions: every editable field plus display names, for the table. */
export async function listTransactions(userId: string, filters: Filters = {}, limit = 200) {
  const to = alias(moneyAccount, "to_account"); // accounts joined twice: From and To
  const parent = alias(transaction, "parent"); // what a reimbursement pays back, for the form's "Pays back" list
  return db
    .select({
      id: transaction.id,
      date: transaction.date,
      amountCents: transaction.amountCents,
      type: transaction.type,
      accountId: transaction.accountId,
      toAccountId: transaction.toAccountId,
      categoryId: transaction.categoryId,
      subcategoryId: transaction.subcategoryId,
      description: transaction.description,
      incomeSource: transaction.incomeSource,
      reimbursesId: transaction.reimbursesId,
      owedCents: transaction.owedCents,
      owedBy: transaction.owedBy,
      splitPeople: transaction.splitPeople,
      eventId: transaction.eventId,
      chapterId: transaction.chapterId,
      source: transaction.source,
      needsReview: transaction.needsReview,
      account: moneyAccount.name,
      toAccount: to.name,
      category: category.name,
      parentDate: parent.date,
      parentDescription: parent.description,
    })
    .from(transaction)
    .innerJoin(moneyAccount, eq(moneyAccount.id, transaction.accountId))
    .leftJoin(to, eq(to.id, transaction.toAccountId))
    .leftJoin(parent, and(eq(parent.id, transaction.reimbursesId), eq(parent.userId, userId)))
    .leftJoin(category, eq(category.id, transaction.categoryId))
    .where(filterWhere(userId, filters))
    .orderBy(desc(transaction.date), desc(transaction.createdAt))
    .limit(limit);
}
export type TableRow = Awaited<ReturnType<typeof listTransactions>>[number];

/** How many of these ids exist in `table` AND belong to this user. */
async function countOwned(
  table: typeof moneyAccount | typeof category | typeof subcategory | typeof transaction | typeof txnGroup,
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
  // Parent must be one of this user's expenses. Not only "owed" ones: imported paybacks link to plain expenses,
  // and requiring owed_cents made those rows fail every re-save (data check, Dec 18).
  if (t.reimbursesId)
    checks.push(countOwned(transaction, userId, [t.reimbursesId], eq(transaction.type, "expense")).then(one));
  // Each link must point at this user's group of the right kind.
  if (t.eventId) checks.push(countOwned(txnGroup, userId, [t.eventId], eq(txnGroup.kind, "event")).then(one));
  if (t.chapterId) checks.push(countOwned(txnGroup, userId, [t.chapterId], eq(txnGroup.kind, "chapter")).then(one));
  return (await Promise.all(checks)).every(Boolean);
}

const onSavings = inArray(moneyAccount.kind, [...SAVING_KINDS]);

/** True if an expense is paid from a savings or investment account (not allowed). Checked only for new rows
 *  or a new account (or a row just turned into an expense), so an old row can still be edited (#19). */
export async function expenseOnSavings(userId: string, t: TxnInput, editingId?: string): Promise<boolean> {
  if (t.type !== "expense") return false;
  if (editingId) {
    const [old] = await db.select({ type: transaction.type, accountId: transaction.accountId }).from(transaction)
      .where(and(eq(transaction.userId, userId), eq(transaction.id, editingId)));
    if (old?.type === "expense" && old.accountId === t.accountId) return false;
  }
  return (await countOwned(moneyAccount, userId, [t.accountId], onSavings)) > 0;
}

export async function insertTransaction(userId: string, t: TxnInput) {
  await db.insert(transaction).values({ ...t, userId, source: "manual" });
  return true;
}

/** True if this user's row is still waiting for its category (auto-added, no rule matched). */
export async function needsReview(userId: string, id: string): Promise<boolean> {
  const [row] = await db.select({ needsReview: transaction.needsReview }).from(transaction)
    .where(and(eq(transaction.userId, userId), eq(transaction.id, id)));
  return row?.needsReview === true;
}

/** Overwrite one of this user's transactions. False if it isn't theirs.
 *  If it stops being an expense, reimbursements pointing at it are unlinked (Colby, Dec 4). */
export async function updateTransaction(userId: string, id: string, t: TxnInput) {
  const mine = and(eq(transaction.userId, userId), eq(transaction.id, id));
  return db.transaction(async (tx) => {
    // Categorizing an auto-added row (or making it a transfer, which has no category) clears its Review badge.
    const reviewed = (t.categoryId || t.type === "transfer") && { needsReview: false };
    const updated = await tx.update(transaction).set({ ...t, ...reviewed, updatedAt: new Date() }).where(mine).returning({ id: transaction.id });
    if (!updated.length) return false;
    if (t.type !== "expense")
      await tx.update(transaction).set({ reimbursesId: null })
        .where(and(eq(transaction.userId, userId), eq(transaction.reimbursesId, id)));
    return true;
  });
}

/** True if every id in the bulk patch is this user's (subcategory must sit under the category). */
export async function ownsPatch(userId: string, p: BulkPatch): Promise<boolean> {
  const one = (n: number) => n === 1;
  const checks: Promise<boolean>[] = [];
  if (p.accountId) checks.push(countOwned(moneyAccount, userId, [p.accountId]).then(one));
  if (p.categoryId) checks.push(countOwned(category, userId, [p.categoryId]).then(one));
  if (p.subcategoryId)
    checks.push(countOwned(subcategory, userId, [p.subcategoryId], eq(subcategory.categoryId, p.categoryId ?? "")).then(one));
  return (await Promise.all(checks)).every(Boolean);
}

/** Apply one patch to many rows, all or nothing (Colby, Dec 4). Returns an error message or null. */
export async function bulkUpdate(userId: string, ids: string[], patch: BulkPatch): Promise<string | null> {
  return db.transaction(async (tx) => {
    const rows = await tx
      .select({ id: transaction.id, type: transaction.type, toAccountId: transaction.toAccountId,
        categoryId: transaction.categoryId, date: transaction.date, description: transaction.description })
      .from(transaction)
      .where(and(eq(transaction.userId, userId), inArray(transaction.id, ids)));
    if (rows.length !== ids.length) return "Some selected transactions no longer exist.";

    // Same rule as expenseOnSavings: no expenses onto savings or investing.
    const toSavings = !!patch.accountId && rows.some((r) => r.type === "expense") &&
      (await tx.select({ id: moneyAccount.id }).from(moneyAccount)
        .where(and(eq(moneyAccount.userId, userId), eq(moneyAccount.id, patch.accountId), onSavings))).length > 0;
    const bad = bulkConflicts(rows, patch, toSavings);
    if (bad.length)
      return `${bad.length} row(s) can't take this change: ${bad.map((r) => `${r.date} ${r.description || r.type}`).join(", ")}. Deselect them and retry.`;

    await tx.update(transaction)
      .set({
        ...patch,
        // A new category without a subcategory clears the old one (no Boba under Transport).
        ...(patch.categoryId && !patch.subcategoryId && { subcategoryId: null }),
        ...(patch.categoryId && { needsReview: false }), // categorized: the Review badge goes
        updatedAt: new Date(),
      })
      .where(and(eq(transaction.userId, userId), inArray(transaction.id, ids)));
    return null;
  });
}

/** What Undo needs to put a deleted transaction back exactly: the row, and the reimbursements that pointed
 *  at it (the delete unlinked them via "set null"). Tags aren't in the UI yet, so they aren't kept. */
export type DeletedTxn = { row: typeof transaction.$inferSelect; childIds: string[] };

export async function deleteTransaction(userId: string, id: string): Promise<DeletedTxn | null> {
  const mine = (tid: SQL) => and(eq(transaction.userId, userId), tid);
  return db.transaction(async (tx) => {
    const children = await tx.select({ id: transaction.id }).from(transaction).where(mine(eq(transaction.reimbursesId, id)));
    const [row] = await tx.delete(transaction).where(mine(eq(transaction.id, id))).returning();
    return row ? { row, childIds: children.map((c) => c.id) } : null;
  });
}

/** Undo: re-insert with the same id (and createdAt, so it sorts where it was), then relink its
 *  reimbursements, but only ones that are still the user's and still unlinked. */
export async function restoreTransaction(userId: string, d: DeletedTxn, t: TxnInput) {
  return db.transaction(async (tx) => {
    await tx.insert(transaction).values({
      ...t, userId, id: d.row.id, createdAt: new Date(d.row.createdAt), source: d.row.source, externalId: d.row.externalId,
      needsReview: d.row.needsReview === true && !t.categoryId && t.type !== "transfer",
    });
    if (d.childIds.length)
      await tx.update(transaction).set({ reimbursesId: d.row.id, updatedAt: new Date() }).where(and(
        eq(transaction.userId, userId), inArray(transaction.id, d.childIds),
        eq(transaction.type, "reimbursement"), isNull(transaction.reimbursesId)));
    return true;
  });
}

/** Expenses and reimbursements from `from` up to (not including) `to`, summed per day, category, account and type.
 *  One trip feeds every dashboard view. Only those two types: transfers and income never count as spending.
 *  Rows with no category land in an "Uncategorized" bucket, so Home agrees with Transactions and the event lists. */
export async function spendingSums(userId: string, from: string, to: string, group?: { kind: GroupKind; id: string }): Promise<SpendingSum[]> {
  const rows = await db
    .select({
      date: transaction.date,
      categoryId: sql<string>`coalesce(${category.id}, ${UNCATEGORIZED.id})`,
      category: sql<string>`coalesce(${category.name}, ${UNCATEGORIZED.name})`,
      accountId: moneyAccount.id,
      account: moneyAccount.name,
      type: transaction.type,
      cents: sql<number>`sum(${transaction.amountCents})::int`,
    })
    .from(transaction)
    .leftJoin(category, eq(category.id, transaction.categoryId))
    .innerJoin(moneyAccount, eq(moneyAccount.id, transaction.accountId))
    .where(and(
      eq(transaction.userId, userId),
      inArray(transaction.type, ["expense", "reimbursement"]),
      gte(transaction.date, from),
      lt(transaction.date, to),
      group ? eq(linkColumn(group.kind), group.id) : undefined,
    ))
    .groupBy(transaction.date, category.id, category.name, moneyAccount.id, moneyAccount.name, transaction.type);
  return rows as SpendingSum[]; // the where clause guarantees only these two types
}

