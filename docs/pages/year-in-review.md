# Year in review

Year in review shows a whole year in one scroll: what you spent, earned and kept, where it went, and the biggest moments.

## What you see

| Area | What it shows |
|---|---|
| **Year switcher** | `‹ 2026 ›`. The next arrow is hidden on the current year. |
| **Hero** | **Spent**: net for the year, with "+$X from friends" under it when paybacks came in |
| **Stats** | **Earned** (income) · **Kept** (earned − spent) · **Transactions** (count) |
| **Month by month** | 12 bars stacked by category color. The biggest month is in full color, with "Biggest month: …" under the chart. |
| **Where it went** | Categories by net spend, each with its share of the total. Past 8 categories, it shows the top 7 plus **Everything else**, so the list still adds up to Spent. |
| **Biggest purchases** | The 5 largest single expenses of the year |
| **Events** | This year's events by total spent |

## What you can do

- **Change the year** with the arrows, or open `/year?year=2025` directly. You can't pick a year after the current one.
- **Open a month** by clicking its bar, which goes to Home for that month (`/?month=2026-07`).
- **Open a category** from **Where it went**. **Everything else** has no page of its own.

## How it works

| Number | Source |
|---|---|
| Spent | `totalSpent` over `spendingSums` for Jan 1 to Dec 31: expenses − paybacks, the same rule as Home |
| Earned | `yearIncome`: income rows in the year |
| Biggest purchases, count | `yearHighlights` |
| Events | `listGroups(userId, "event")`, filtered to events that start in the year |

```mermaid
flowchart LR
  S["spendingSums(year)"] --> T["totalSpent → Spent"]
  S --> C["spendingBy(category) → Where it went"]
  S --> M["inMonth × 12 → Month by month"]
  I["yearIncome(year)"] --> K["Kept = Earned − Spent"]
  T --> K
```

> [!NOTE]
> Transfers to savings or investments count in neither **Spent** nor **Earned**. Money you moved into savings is part of what **Kept** measures.

## Keyboard shortcuts

There are no page-specific shortcuts.
