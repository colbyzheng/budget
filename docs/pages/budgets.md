# Budgets

Budgets compares this month's net spending with a $750 monthly budget, and each category with its own limit.

## What you see

| Area | What it shows |
|---|---|
| **Hero** | **Left of $750**, or **Over $750** once you pass it |
| **Stats** | **Spent** (net, all categories) · **Days left** (today included) · **Over limit** (how many categories are over their limit) |
| **Month meter** | One bar of net spending against $750, marked at the $500 warning. It turns red past $750. |
| **Limits** | Each category that has a limit: `spent / limit` and a bar marked at the limit, red when over |
| **No limit** | Categories without a limit, with no bar |

Rows are sorted by spending, biggest first. Home's **This month** card shows the same `spent / limit` on its category rows.

## What you can do

- **Set a limit.** Click the limit and type an amount, such as `300`. Press Enter or click away to save, or press Escape to cancel.
- **Remove a limit.** Clear the box and save.

| Validation (`setBudget`) | Message |
|---|---|
| Not a number | "Enter an amount, like 300." |
| Over `MAX_CENTS` | "Budgets go up to $21,474,836.47." |

## Rules

| Rule | Constant or function |
|---|---|
| The monthly budget is $750. | `MONTHLY_BUDGET_CENTS = 75000` (`src/lib/alerts.ts`) |
| Every category counts toward the $750, whether or not it has a limit. The category limits don't need to add up to $750. | `budgets/page.tsx` |
| Spending is net: expenses − paybacks. Transfers and income don't count. | `totalSpent`, `spendingBy` |
| No rollover. Unused budget doesn't carry into next month. | — |
| A limit **carries forward**. The latest limit set in or before a month applies to that month. Setting a limit saves it from this month on. | `limitsFor` (`src/lib/budgets.ts`) |
| Left = limit − spent. Below 0 means over. | `budgetUse` |

## How it works

```mermaid
flowchart TD
  R["Saved limits (category, month, limitCents)"] --> LF["limitsFor(rows, month): latest limit on or before this month"]
  S["spendingSums for this month"] --> SB["spendingBy(category): net per category"]
  S --> TS["totalSpent: net for the month"]
  LF --> ROW["Category rows: spent / limit"]
  SB --> ROW
  TS --> LEFT["Left = $750 − net spent"]
  LEFT --> HERO["Budgets hero"]
  TS --> SAFE["safeToSpend(spent, dueSubs, today)"]
  DUE["Subscriptions still due this month"] --> SAFE
  SAFE --> OUT["Safe to spend: left and per day"]
```

**Safe to spend** appears on [Subscriptions](subscriptions.md):

```
left    = MONTHLY_BUDGET_CENTS − net spent − subscriptions still due this month
per day = max(0, floor(left / daysLeft(today)))
```

For example, on Dec 18 with $300.00 spent and a $10.00 subscription still due, left is $440.00. Over the 14 days left, that's $31.42 a day.

> [!NOTE]
> The $500 warning (`MONTHLY_WARNING_CENTS`) is a separate, earlier line from the $750 budget. See [Home](home.md#the-500-warning).

## Keyboard shortcuts

| Key | Action |
|---|---|
| Enter | Save a limit |
| Escape | Cancel the edit |
