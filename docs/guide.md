# Guide

One short section per page: what it shows, what you can do, and the rule behind it. Every number is **net** (expenses − paybacks). Transfers never count. Back to the [overview](README.md).

## Home

One month of spending at a glance.

- **Shows:** the $500 banner, a month picker (`?month=`), account chips (`?account=`) that recount every widget for one account, and a widget board: This month, Pace, Calendar, Share by category, By day of the week, Events, Month by month.
- **Do:** change month (arrows, ←/→, swipe, year grid); click a category row to open `/categories/<id>`; **Customize home** to move, resize (S/M/L), remove or add tiles, then **Done**, **Reset** or **Cancel**.
- **Rule:** one query (`spendingSums`) loads two years of daily sums, and every widget is cut from it (`inMonth`, `spendingBy`, `dailySpent`, `cumulativeByDay` in `src/lib/spending.ts`). The board starts from `DEFAULT_LAYOUT`; `parseLayout` falls back to it if a saved layout is broken.

### The $500 warning

`MONTHLY_WARNING_CENTS = 50000` (`src/lib/alerts.ts`). The **banner** shows while this month's net spending across every account is over $500, whatever account or month you're viewing; **✕** hides it for the day (`spend-banner-dismissed` cookie). The **push** goes to every device with [notifications](#settings) on, at most once a month. See the flow under [Add a transaction](#add-a-transaction).

## Transactions

Add, find and fix every row, one month at a time. A search can look through all months.

- **Shows:** totals for the rows on screen (Spending, Back, Income, count), tabs **All · Out · In · Transfers**, filter chips (Account, Type, Category, Subcategory, Event, Chapter), and one card per day.
- **Do:** click a cell to edit it (Enter saves, Escape cancels); **Open** for a full edit; **✕** deletes with an 8-second **Undo**; tick rows for a bulk edit of account or category.
- **Rule:** filters live in the URL (`parseFilters`). Bulk edit is all-or-nothing (`bulkConflicts`, up to 500 rows): it fails if a transfer would go to its own account, an expense would land on savings, or a transfer would get a category.
- **⌘K** finds pages, accounts and categories in the browser, plus events, chapters and the newest 8 matching transactions on the server (2+ characters).

### Add a transaction

The **+** button (or `n`) opens the Add panel on any signed-in page. `parseTxnInput` (`src/lib/txn-input.ts`) checks each field for the type: amount > $0 with at most 2 decimals; a category is required on an expense and not allowed on a transfer; a transfer's To must differ from From; **Paid with** hides savings and investment accounts (`SAVING_KINDS`). `suggestCategory` fills an empty category from your past rows of the same type. After **Add**, the panel stays open and only the per-receipt fields clear (`PER_RECEIPT`).

```mermaid
flowchart TD
  A["+ panel (n): Add"] --> V{"parseTxnInput + ownsRefs: valid and yours?"}
  V -- No --> E["Error line in the panel"]
  V -- Yes --> B["monthNet(): net spent before"]
  B --> W["insertTransaction, then revalidatePath"]
  W --> D["after(): monthNet() again"]
  D --> F{"crossedWarning: before ≤ $500 and after > $500?"}
  F -- No --> X["Stop"]
  F -- Yes --> H{"claimAlertMonth(month): first claim this month?"}
  H -- No --> X
  H -- Yes --> P["sendNotification to each device"]
  P -. "404 / 410" .-> R["Delete that subscription"]
  P -- "every send failed" --> G["Give the month back"]
```

`claimAlertMonth` is one conditional upsert on `user_settings.last_alert_month`, so two racing saves can't both send. Dipping under $500 and crossing again sends nothing. Import runs the same check; undo and bulk edit never push.

## Balances

What each account holds, what you owe on cards, and net worth over time.

- **Shows:** net worth with its change vs last month and a month-end line, **Have** vs **Owe**, and account tiles grouped into Cash, Credit cards, and Savings & investing (`BUCKETS`, `bucketOf`).
- **Do:** pick a tile for its panel (latest 25 transactions); **Update balance** with the real number from your bank to fix drift.
- **Rule:** a balance starts at the latest snapshot and adds every later transaction (`balancesOn` in `src/lib/balances.ts`, `accountBalance` in `src/lib/balance.ts`). Card snapshots are entered as what you owe and counted as negative. A snapshot older than 30 days gets a nudge.

## Events and chapters

Group transactions by a stretch of time. An **event** is short and has an end date (a trip). A **chapter** is longer and can still be running (an internship). A row can belong to one of each.

- **Shows:** Spent, Earned and Kept for the group, day or week bars, a **Before** group for purchases dated before the start, and the linked rows.
- **Do:** create one (name, start, end); link rows from the group page, the + panel or Transactions; unlink; delete (rows stay, `ON DELETE SET NULL`).
- **Rule:** an event needs an end date; the end is on or after the start; link 1–500 rows at once (`createGroup`, `linkToGroup`). Totals use the same `spendingSums` as Home.

## Budgets

This month's net spending against a $750 budget, and each category against its own limit.

- **Shows:** **Left of $750** (or **Over $750**), Spent, Days left, Over limit, a month meter marked at $500, and `spent / limit` rows.
- **Do:** click a limit and type an amount (`setBudget`); clear it to remove the limit.
- **Rule:** `MONTHLY_BUDGET_CENTS = 75000`. Every category counts toward the $750, and limits don't need to add up to it. No rollover. A limit carries forward: the latest one set in or before a month applies (`limitsFor`, `src/lib/budgets.ts`). Left = limit − spent (`budgetUse`).

```mermaid
flowchart TD
  R["Saved limits (category, month)"] --> LF["limitsFor(): latest limit on or before this month"]
  S["spendingSums for the month"] --> SB["spendingBy(): net per category"]
  S --> TS["totalSpent(): net for the month"]
  LF --> ROW["Category rows: spent / limit"]
  SB --> ROW
  TS --> LEFT["Left = $750 − net spent"]
  LEFT --> SAFE["safeToSpend(): minus subscriptions still due"]
  SAFE --> OUT["Safe to spend: left and per day"]
```

Safe to spend (on [Subscriptions](#subscriptions)) is `left = $750 − net spent − subscriptions still due`, `per day = max(0, floor(left / daysLeft))`. On Dec 18 with $300 spent and $10 due, that's $440 left, $31.42 a day.

## Subscriptions

Charges that repeat monthly, what they cost, and what's safe to spend.

- **Shows:** monthly cost, Safe to spend, Active / Next due / A year, and an Upcoming list (upcoming, due, late).
- **Do:** **Remove** a wrong one or **Add** a missed one; each is saved as a pin (`pinSubscription`, `keep: true/false`).
- **Rule:** `findSubscriptions` groups the last year of expenses by `subKey(description)` and keeps runs of 3+ charges, 25–35 days apart, within $1. Next = last + 1 month; **due** up to `GRACE_DAYS` (3) past, then **late**. Late ones don't count toward Safe to spend.

## Settle up

Money friends owe you for shared expenses, and the paybacks that cleared it.

- **Shows:** **Owed to you** with one card per person, and **Paid back** with one card per settled expense and a chip per payer.
- **Do:** add an expense with **Split with others** (`splitOwed` rounds down, so you absorb the leftover cent); add a `reimbursement` and pick it in **Pays back** (`rankParents`); **Mark settled** with an 8-second Undo.
- **Rule:** left = owed − paybacks, never below $0 (`owedLeft`, `src/lib/settle.ts`). Settled is computed from paybacks; a manual Mark settled (`settledAt`) overrides it (`isSettled`).

```mermaid
flowchart TD
  E["Expense with owedCents and owedBy"] --> R["Reimbursement linked via Pays back (reimbursesId)"]
  R --> SUM["Sum of linked paybacks"]
  SUM --> Q{"isSettled? paybacks ≥ owed, or settledAt set"}
  Q -- No --> OWED["Owed: card per person, owedLeft"]
  Q -- Yes --> PAID["Paid back: card per expense, payer chips"]
  M["Mark settled"] -->|"settledAt = now"| Q
  U["Undo"] -->|"settledAt = null"| Q
```

Delete the paybacks and the expense moves back to **Owed** on its own. A manual `settledAt` always wins.

## Year in review

A whole year in one scroll (`/year?year=`).

- **Shows:** Spent (net, with "+$X from friends"), Earned, Kept, Transactions, 12 stacked month bars, Where it went (top 7 + Everything else), 5 biggest purchases, and events.
- **Do:** switch year (not past the current one); click a bar for that month on Home; open a category.
- **Rule:** Spent is `totalSpent` over `spendingSums` for the year, the same rule as Home. Earned is `yearIncome`. Kept = Earned − Spent. Transfers count in neither.

## Minor pages

### Import

Pick the account, choose a bank CSV, review the preview of new rows, then **Add N**. `parseBankCsv` runs in the browser and reads card, checking and debit/credit layouts. `newBankRows` drops rows already in the app (same account, same amount, within 3 days). `guessType` and then your [rules](#rules) or `suggestCategory` fill type and category. Saves use a hashed `external_id` with `ON CONFLICT DO NOTHING`, so the same file imports once. Max 2,000 rows. Card payments start unticked.

### Rules

A rule gives imported rows a category when the description **contains** a word, ignoring case (`ruleFor`, `src/lib/rules.ts`). Longer words win. A rule only fills an empty category (`categorize`). A live preview shows matches as you type. Rules apply to Import and to auto-added purchases; the + panel uses `suggestCategory`.

### Settings

The **Notifications** switch subscribes this device to the $500 push (`savePush`). On iPhone it only works from the Home Screen app. The eye button in the top bar blurs every amount; showing them again needs a 4–8 digit PIN (`validPin`), hashed with `scrypt` (`hashPin`) and compared in constant time. `PIN_TRIES = 5` wrong in a row locks it for `PIN_LOCK_MS` (5 minutes).

### Auto-add (Apple Pay)

An iPhone Shortcuts automation (Wallet **Transaction** trigger) posts each tap to `POST /api/ingest` as JSON: `amount`, `merchant`, `card`. It signs in with a key from **Settings → Auto-add** (`Authorization: Bearer …`), shown once; only its SHA-256 is stored. `parseAmount` turns "$12.34" into cents, `matchCard` finds the account by the card's name, and `isRetry` drops a repeat of the same card, merchant and amount within 60 seconds (`src/lib/ingest.ts`). The row goes straight into Transactions with `source = sync` and counts like a manual add. A [rule](#rules) picks its category; with none it gets a **Review** badge and sits in Home's Review list until you choose one. A card name that matches no account waits in Settings until you say which account it is; that answer is remembered, and can be changed or removed under **Remembered cards**. Or **Dismiss** it (deletes its waiting purchases); that isn't remembered, so the next tap on that card waits again. Words many names share ("card", "cash", "checking", "apple") never decide a match. Import already skips a bank row that matches an app row, so an auto-added purchase isn't imported twice.
