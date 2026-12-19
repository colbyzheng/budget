# Budget documentation

Budget is a personal finance web app for one person. It replaces a spreadsheet budget. You log what you spend, see where it went, and get a heads-up before the month gets away from you. A read-only demo account is planned so visitors can look around.

The page-by-page guide is in [guide.md](guide.md).

## Core ideas

| Idea | What it means for you |
|---|---|
| **Net spending** | Spending = expenses − paybacks (`totalSpent` in `src/lib/spending.ts`). If you pay $60 for dinner and a friend sends $20 back, you spent $40. A payback counts in the month it arrives. |
| **Transfers aren't spending** | Paying a card bill or moving money into savings is a `transfer`. It moves money between your own accounts and never counts toward spending or budgets. |
| **Integer cents** | Every amount is stored as whole cents (`$12.50` → `1250`). `parseCents` and `formatCents` in `src/lib/money.ts` convert at the edges, so totals never drift by a fraction of a cent. |
| **One user, scoped everywhere** | Every table has a `user_id`. Every query filters by the signed-in user, and Postgres row-level security blocks every other path into the tables. |

## Features

The **+** panel (`n`) and **⌘K** search sit on every signed-in page.

| Page | What it does | Details |
|---|---|---|
| Home | Month dashboard with custom widgets, plus the $500 banner and push alert | [Home](guide.md#home) |
| Transactions | Quick add, editable table, filters, bulk edit, undo, ⌘K search | [Transactions](guide.md#transactions) |
| Balances | Account balances and net worth over time | [Balances](guide.md#balances) |
| Events & Chapters | Trips and longer periods, with their spending | [Events and chapters](guide.md#events-and-chapters) |
| Budgets | $750 monthly budget and category limits | [Budgets](guide.md#budgets) |
| Subscriptions | Recurring charges and safe to spend | [Subscriptions](guide.md#subscriptions) |
| Settle up | Who owes you, and what was paid back | [Settle up](guide.md#settle-up) |
| Year in review | Spent, earned and kept for a year | [Year in review](guide.md#year-in-review) |
| Import | Bank CSV import with dedupe | [Import](guide.md#import) |
| Rules | Auto-categorize imports by keyword | [Rules](guide.md#rules) |
| Settings | Push notifications, PIN, hide amounts | [Settings](guide.md#settings) |

## Tech stack

Next.js 16 (App Router, Server Actions, Cache Components) · React 19 · TypeScript (strict) · Tailwind CSS 4 · Drizzle ORM · Postgres on Supabase · Better Auth (Google sign-in) · Web Push (VAPID) · Vitest · GitHub Actions · Vercel.

## Architecture

```mermaid
flowchart LR
  B["Browser (React client components)"] -->|"form / call"| SA["Next.js Server Actions"]
  B -->|"page request"| RSC["Server Components"]
  SA --> S["requireUserId()"]
  RSC --> S
  S --> Q["Drizzle queries (WHERE user_id = me)"]
  Q --> PG[("Postgres, RLS on every app table")]
  SA -.->|"after()"| WP["Web Push"]
```

> [!NOTE]
> RLS is on with no policies. Only the app's server connection can read the tables, so Supabase's public Data API can't reach them. The 4 Better Auth tables don't have RLS enabled yet (pending).
