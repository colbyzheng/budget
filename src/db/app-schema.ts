// App tables (M2). Rules derived by Colby; see SPEC.md.
// Every table has user_id; the app scopes every query to the signed-in user.
// RLS is on with no policies, so only the server connection can read these tables.
import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { user } from "./auth-schema";
import { INCOME_SOURCES, TXN_TYPES } from "@/lib/txn-input";

const id = () => text("id").primaryKey().$defaultFn(() => crypto.randomUUID());
const userId = () =>
  text("user_id").notNull().references(() => user.id, { onDelete: "cascade" });
const timestamps = {
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
};

export const accountKind = pgEnum("account_kind", [
  "credit", "checking", "cash", "wallet", "prepaid", "savings", "investment", "legacy",
]);
export const txnType = pgEnum("txn_type", TXN_TYPES);
export const txnSource = pgEnum("txn_source", ["manual", "import", "sync"]);
export const incomeSource = pgEnum("income_source", INCOME_SOURCES);

export const moneyAccount = pgTable(
  "money_account",
  {
    id: id(),
    userId: userId(),
    name: text("name").notNull(),
    kind: accountKind("kind").notNull(),
    archivedAt: timestamp("archived_at"), // archive instead of delete
    ...timestamps,
  },
  (t) => [uniqueIndex("money_account_user_name").on(t.userId, sql`lower(${t.name})`)],
).enableRLS();

export const category = pgTable(
  "category",
  { id: id(), userId: userId(), name: text("name").notNull(), ...timestamps },
  (t) => [uniqueIndex("category_user_name").on(t.userId, sql`lower(${t.name})`)],
).enableRLS();

export const subcategory = pgTable(
  "subcategory",
  {
    id: id(),
    userId: userId(),
    categoryId: text("category_id")
      .notNull()
      .references(() => category.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("subcategory_category_name").on(t.categoryId, sql`lower(${t.name})`),
    unique("subcategory_id_category").on(t.id, t.categoryId), // target of the (sub, category) pair
  ],
).enableRLS();

export const tag = pgTable(
  "tag",
  { id: id(), userId: userId(), name: text("name").notNull(), ...timestamps },
  (t) => [uniqueIndex("tag_user_name").on(t.userId, sql`lower(${t.name})`)],
).enableRLS();

export const groupKind = pgEnum("group_kind", ["event", "chapter"]);

// Groups of transactions (Colby, Dec 16–17). An event has dates (a trip, move-in week, a formal); a chapter is a
// stretch of life, like an internship, and may still be open (no end date). A transaction can be in one event AND one
// chapter (a work trip during an internship). The table and its link column keep their first names (trip, trip_id):
// "Trips" became "Events" on Dec 17, and renaming them would rewrite the table for no gain.
export const txnGroup = pgTable(
  "trip",
  {
    id: id(),
    userId: userId(),
    kind: groupKind("kind").notNull().default("event"),
    name: text("name").notNull(),
    startDate: date("start_date", { mode: "string" }).notNull(),
    endDate: date("end_date", { mode: "string" }), // empty = still going (chapters only)
    ...timestamps,
  },
  (t) => [
    index("trip_user_start").on(t.userId, t.startDate),
    check("trip_dates_in_order", sql`${t.endDate} is null or ${t.endDate} >= ${t.startDate}`),
    check("trip_has_end", sql`${t.kind} = 'chapter' or ${t.endDate} is not null`),
  ],
).enableRLS();

export const transaction = pgTable(
  "transaction",
  {
    id: id(),
    userId: userId(),
    date: date("date", { mode: "string" }).notNull(),
    amountCents: integer("amount_cents").notNull(),
    type: txnType("type").notNull(),
    // Accounts can't be deleted while used: archive or reassign first.
    accountId: text("account_id")
      .notNull()
      .references(() => moneyAccount.id, { onDelete: "restrict" }),
    toAccountId: text("to_account_id").references(() => moneyAccount.id, {
      onDelete: "restrict",
    }),
    categoryId: text("category_id").references(() => category.id, { onDelete: "restrict" }),
    subcategoryId: text("subcategory_id"),
    description: text("description").notNull().default(""),
    incomeSource: incomeSource("income_source"),
    // Deleting the expense keeps its reimbursements, unlinked.
    reimbursesId: text("reimburses_id").references((): AnyPgColumn => transaction.id, {
      onDelete: "set null",
    }),
    owedCents: integer("owed_cents"),
    owedBy: text("owed_by"),
    // Settle-up's "mark settled" (Colby, Dec 18): what's left of owed_cents won't be chased (forgiven, paid in cash).
    settledAt: timestamp("settled_at"),
    // Head count for an even split, so editing can show it again. Empty when "owed" was typed by hand.
    splitPeople: integer("split_people"),
    // Deleting an event or chapter keeps its transactions, unlinked.
    eventId: text("trip_id").references(() => txnGroup.id, { onDelete: "set null" }),
    chapterId: text("chapter_id").references(() => txnGroup.id, { onDelete: "set null" }),
    source: txnSource("source").notNull().default("manual"), // "sync" = auto-added (Apple Pay, M12)
    externalId: text("external_id"),
    // Auto-added with no rule to pick a category (M12): shows a Review badge until it's categorized.
    needsReview: boolean("needs_review").notNull().default(false),
    ...timestamps,
  },
  (t) => [
    index("transaction_user_date").on(t.userId, t.date),
    unique("transaction_external").on(t.userId, t.source, t.externalId),
    // Subcategory must belong to the chosen category.
    foreignKey({
      name: "transaction_subcategory_matches_category",
      columns: [t.subcategoryId, t.categoryId],
      foreignColumns: [subcategory.id, subcategory.categoryId],
    }),
    check("amount_positive", sql`${t.amountCents} > 0`),
    check("transfer_iff_to_account", sql`(${t.type} = 'transfer') = (${t.toAccountId} is not null)`),
    check("transfer_not_to_self", sql`${t.toAccountId} <> ${t.accountId}`),
    check("subcategory_needs_category", sql`${t.subcategoryId} is null or ${t.categoryId} is not null`),
    // An auto-added expense may wait for its category, but only while it's flagged for review.
    check("expense_has_category", sql`${t.type} <> 'expense' or ${t.categoryId} is not null or ${t.needsReview}`),
    check("reimburses_only_reimbursement", sql`${t.reimbursesId} is null or ${t.type} = 'reimbursement'`),
    check("income_source_only_income", sql`${t.incomeSource} is null or ${t.type} = 'income'`),
    check(
      "owed_valid",
      sql`${t.owedCents} is null or (${t.type} = 'expense' and ${t.owedCents} > 0 and ${t.owedCents} <= ${t.amountCents})`,
    ),
    check("split_people_valid", sql`${t.splitPeople} is null or (${t.owedCents} is not null and ${t.splitPeople} >= 2)`),
  ],
).enableRLS();

export const transactionTag = pgTable(
  "transaction_tag",
  {
    userId: userId(),
    transactionId: text("transaction_id")
      .notNull()
      .references(() => transaction.id, { onDelete: "cascade" }),
    tagId: text("tag_id")
      .notNull()
      .references(() => tag.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.transactionId, t.tagId] })],
).enableRLS();

export const budget = pgTable(
  "budget",
  {
    id: id(),
    userId: userId(),
    categoryId: text("category_id")
      .notNull()
      .references(() => category.id, { onDelete: "cascade" }),
    month: date("month", { mode: "string" }).notNull(), // always the 1st
    limitCents: integer("limit_cents").notNull(),
    ...timestamps,
  },
  (t) => [
    unique("budget_user_category_month").on(t.userId, t.categoryId, t.month),
    check("budget_month_is_first", sql`extract(day from ${t.month}) = 1`),
    check("budget_limit_positive", sql`${t.limitCents} > 0`),
  ],
).enableRLS();

export const balanceSnapshot = pgTable(
  "balance_snapshot",
  {
    id: id(),
    userId: userId(),
    accountId: text("account_id")
      .notNull()
      .references(() => moneyAccount.id, { onDelete: "restrict" }),
    date: date("date", { mode: "string" }).notNull(),
    balanceCents: integer("balance_cents").notNull(),
    ...timestamps,
  },
  (t) => [
    unique("balance_snapshot_account_date").on(t.accountId, t.date),
    check("balance_not_negative", sql`${t.balanceCents} >= 0`),
  ],
).enableRLS();

export const pushSubscription = pgTable("push_subscription", {
  id: id(),
  userId: userId(),
  endpoint: text("endpoint").notNull().unique(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  ...timestamps,
}).enableRLS();

// One row per user (Colby, Dec 16): the PIN that shows hidden amounts, and the home page's widget layout.
export const userSettings = pgTable("user_settings", {
  userId: text("user_id").primaryKey().references(() => user.id, { onDelete: "cascade" }),
  pinHash: text("pin_hash"), // "salt:hash" from scrypt; never the PIN itself
  pinFailures: integer("pin_failures").notNull().default(0),
  pinLockedUntil: timestamp("pin_locked_until"), // 5 wrong PINs lock it for a while
  homeLayout: jsonb("home_layout"), // [{ id, size }] in order; null = the default layout
  lastAlertMonth: text("last_alert_month"), // "YYYY-MM" of the last $500 push, so it fires once a month
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}).enableRLS();

// Auto-categorize (Colby, Dec 18): a description containing `match` gets this category when it has none.
export const categoryRule = pgTable("category_rule", {
  id: id(),
  userId: userId(),
  match: text("match").notNull(),
  categoryId: text("category_id").notNull().references(() => category.id, { onDelete: "cascade" }),
  subcategoryId: text("subcategory_id"),
  ...timestamps,
}, (t) => [uniqueIndex("category_rule_user_match").on(t.userId, sql`lower(${t.match})`)]).enableRLS();

// Subscriptions you added or removed by hand (Colby, Dec 18), by the same key the finder groups on.
export const subscriptionPin = pgTable("subscription_pin", {
  userId: userId(),
  key: text("key").notNull(),
  keep: boolean("keep").notNull(), // true: always a subscription; false: never
  ...timestamps,
}, (t) => [primaryKey({ columns: [t.userId, t.key] })]).enableRLS();

// Auto-add (M12): the iPhone's Apple Pay shortcut posts each tap to /api/ingest with a key.
// One key per user. Only its SHA-256 is kept, so a database leak can't be replayed as a key.
export const ingestToken = pgTable("ingest_token", {
  userId: text("user_id").primaryKey().references(() => user.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  hint: text("hint").notNull(), // the key's last 4 characters, to recognise it in Settings
  lastEventAt: timestamp("last_event_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}).enableRLS();

// Which account a Wallet card name means, once Colby has said so (names that match an account need no row).
export const ingestCard = pgTable("ingest_card", {
  userId: userId(),
  card: text("card").notNull(), // lower-cased, single-spaced (cardKey)
  accountId: text("account_id").notNull().references(() => moneyAccount.id, { onDelete: "cascade" }),
  ...timestamps,
}, (t) => [primaryKey({ columns: [t.userId, t.card] })]).enableRLS();

export const ingestStatus = pgEnum("ingest_status", ["added", "waiting"]);

// Every event the endpoint accepted, as it arrived. "waiting" = its card isn't matched to an account yet.
export const ingestEvent = pgTable("ingest_event", {
  id: id(),
  userId: userId(),
  source: text("source").notNull(), // "apple_pay" now; alert texts later
  card: text("card").notNull(),
  merchant: text("merchant").notNull(),
  cents: integer("cents").notNull(), // money out is positive, money in negative (a bank row's sign)
  date: date("date", { mode: "string" }).notNull(), // the day it arrived, in Colby's timezone
  status: ingestStatus("status").notNull(),
  // Deleting the transaction keeps the event, unlinked.
  transactionId: text("transaction_id").references(() => transaction.id, { onDelete: "set null" }),
  raw: jsonb("raw").notNull(), // the fields as sent
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  index("ingest_event_user_created").on(t.userId, t.createdAt),
  check("ingest_event_cents_nonzero", sql`${t.cents} <> 0`),
]).enableRLS();
