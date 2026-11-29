// App tables (M2). Colby writes this file. See SPEC.md for the product rules.
//
// Imports you'll likely want:
//   import { sql } from "drizzle-orm";
//   import { pgTable, pgEnum, text, integer, date, timestamp, check, index, uniqueIndex, primaryKey } from "drizzle-orm/pg-core";
//   import { user } from "./auth-schema";
//
// Conventions:
// - ids: text("id").primaryKey().$defaultFn(() => crypto.randomUUID())
// - every table: userId text("user_id").notNull().references(() => user.id, { onDelete: "cascade" })
// - money: integer("..._cents"), always > 0 (type says direction)
// - dates: date("date", { mode: "string" }) -> "2026-11-28"
// - end each table with .enableRLS() (RLS on, no policies = only the app can read it)
// - copy the `timestamps` helper from auth-schema.ts
//
// Enums (pgEnum):
//   account_kind: credit, checking, cash, wallet, prepaid, savings, investment, legacy
//   txn_type:     expense, income, transfer, reimbursement
//   txn_source:   manual, import, sync
//   income_source: job, financial_aid, family, other
//
// Tables:
// 1. money_account     name, kind
// 2. category          name                      (unique per user)
// 3. subcategory       categoryId -> category, name
// 4. tag               name                      (unique per user)
// 5. transaction       date, amountCents, type, accountId, toAccountId?, categoryId?, subcategoryId?,
//                      description, incomeSource?, reimbursesId? -> transaction,
//                      owedCents?, owedBy?, source, externalId?
//                      checks: amount > 0; toAccountId set if and only if type = transfer;
//                              toAccountId <> accountId;
//                              reimbursesId set only when type = reimbursement
//                      index on (userId, date)
// 6. transaction_tag   transactionId, tagId      (composite primary key)
// 7. budget            categoryId, month (date, 1st of month), limitCents   (unique: user+category+month)
// 8. balance_snapshot  accountId, date, balanceCents   (can be negative? decide)
// 9. push_subscription endpoint (unique), p256dh, auth
//
// When done: export * from "./app-schema" is already in schema.ts. Then run
//   npm run db:generate   (writes drizzle/0001_*.sql, read it before migrating)
export {};
