# Budget documentation

Budget is a personal finance web app for one person. It replaces a spreadsheet budget. You log what you spend, see where it went, and get a heads-up before the month gets away from you. A read-only demo account is planned so visitors can look around.

## Core ideas

| Idea | What it means for you |
|---|---|
| **Net spending** | Spending = expenses − paybacks (`totalSpent` in `src/lib/spending.ts`). If you pay $60 for dinner and a friend sends $20 back, you spent $40. A payback counts in the month it arrives. |
| **Transfers aren't spending** | Paying a card bill or moving money into savings is a `transfer`. It moves money between your own accounts and never counts toward spending or budgets. |
| **Integer cents** | Every amount is stored as whole cents (`$12.50` → `1250`). `parseCents` and `formatCents` in `src/lib/money.ts` convert at the edges, so totals never drift by a fraction of a cent. |
| **One user, scoped everywhere** | Every table has a `user_id`. Every query filters by the signed-in user, and Postgres row-level security blocks every other path into the tables. |

## Page map

```mermaid
flowchart LR
  Nav["Top bar"] --> Home
  Nav --> Tx["Transactions"]
  Nav --> Bal["Balances"]
  Nav --> Ev["Events"]
  Nav --> More["More ▾"]
  More --> Bud["Budgets"]
  More --> Ch["Chapters"]
  More --> Set["Settle up"]
  More --> Sub["Subscriptions"]
  More --> Yr["Year in review"]
  More --> Imp["Import"]
  More --> Rul["Rules"]
  More --> Stg["Settings"]
  Plus["+ panel (n)"] -.-> Tx
  K["⌘K search"] -.-> Tx
```

The **+** button and **⌘K** search sit on every signed-in page.

## Features

| Feature | Where | Details |
|---|---|---|
| Quick add with category suggestions | + panel | [Transactions](pages/transactions.md#add-a-transaction) |
| Editable table, filters, bulk edit, undo | Transactions | [Transactions](pages/transactions.md) |
| Search and jump anywhere | ⌘K | [Transactions](pages/transactions.md#search-with-k) |
| Month dashboard with customizable widgets | Home | [Home](pages/home.md) |
| $500 banner and push alert | Home, phone | [Home](pages/home.md#the-500-warning) |
| Account balances and net worth | Balances | [Balances](pages/balances.md) |
| Trips and longer periods | Events, Chapters | [Events & Chapters](pages/events-and-chapters.md) |
| $750 monthly budget and category limits | Budgets | [Budgets](pages/budgets.md) |
| Recurring charges and safe to spend | Subscriptions | [Subscriptions](pages/subscriptions.md) |
| Who owes you | Settle up | [Settle up](pages/settle-up.md) |
| Spending, income and kept per year | Year in review | [Year in review](pages/year-in-review.md) |
| Bank CSV import with dedupe | Import | [Import](pages/import.md) |
| Auto-categorize by keyword | Rules | [Rules](pages/rules.md) |
| Notifications, PIN, hide amounts | Settings, top bar | [Settings](pages/settings.md) |

## Tech stack

Next.js 16 (App Router, Server Actions, Cache Components) · React 19 · TypeScript (strict) · Tailwind CSS 4 · Drizzle ORM · Postgres on Supabase · Better Auth (Google sign-in) · Web Push (VAPID) · Vitest · GitHub Actions · Vercel.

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

## Pages

[Home](pages/home.md) · [Transactions](pages/transactions.md) · [Balances](pages/balances.md) · [Events & Chapters](pages/events-and-chapters.md) · [Budgets](pages/budgets.md) · [Subscriptions](pages/subscriptions.md) · [Settle up](pages/settle-up.md) · [Year in review](pages/year-in-review.md) · [Import](pages/import.md) · [Rules](pages/rules.md) · [Settings](pages/settings.md)
