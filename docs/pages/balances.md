# Balances

Balances shows what each account holds, what you owe on cards, and your net worth over time.

## What you see

| Area | What it shows |
|---|---|
| **Net worth** | The total of every account, its change since last month (↑ or ↓, "vs Nov"), and a line of month-end totals. Drag across the line to read past months. A bar compares **Have** (accounts above $0) with **Owe** (accounts below $0). |
| **Account tiles** | One tile per account, grouped into **Cash**, **Credit cards** and **Savings & investing** (`BUCKETS`). Each tile shows the name, the kind, the balance and a faint line of recent months. |
| **Account panel** | Opens when you pick a tile: the balance, its line, the date it was last updated, **Update balance**, and the latest 25 transactions with each one's effect (+ in, − out). On desktop it sits beside the tiles. On a phone it opens as a sheet. |

Credit card tiles show what you owe as a positive number.

## What you can do

- **Pick an account** to open its panel.
- **Update a balance.** Type the real balance from your bank's app (for example `1250.00`, or for a card what you owe) and a date. The app counts forward from that number. Use this to fix drift from a missed transaction.

> [!TIP]
> A balance entered in the last 30 days reads as current. An older one shows a quiet nudge to update it.

## How it works

Each balance starts from your latest snapshot, then adds every transaction dated after it (`balancesOn`, `src/lib/balances.ts`).

| Rule | Where |
|---|---|
| An expense or transfer takes money out of `accountId`. Income or a payback adds to it. A transfer adds to `toAccountId`. | `accountBalance`, `src/lib/balance.ts` |
| A card snapshot is entered as what you owe (positive) and counted as negative. | `balancesOn` |
| Grouping: `credit` and `legacy` → Credit cards; `savings` and `investment` → Savings & investing; everything else → Cash. | `bucketOf` |
| Net worth is the sum of every account's balance. | `NetWorth` |
| The line has one point per month-end since your first snapshot or transaction. The current month uses today. | `balances/page.tsx` |

```mermaid
flowchart LR
  S["Latest snapshot on or before the date"] --> A["Start balance (card: negated)"]
  T["Transactions after the snapshot"] --> B["accountBalance()"]
  A --> B
  B --> C["Account balance"]
  C --> N["Net worth = sum of all accounts"]
```

| Validation (`setBalance`) | Message |
|---|---|
| Account not yours | "Choose an account." |
| Bad date | "Pick a date." |
| Not a number | "Enter the balance, like 1250.00 (for a card, what you owe)." |
| Over `MAX_CENTS` | "Balances go up to $21,474,836.47." |

## Keyboard shortcuts

There are no page-specific shortcuts. `n` and ⌘K work here as they do everywhere.
