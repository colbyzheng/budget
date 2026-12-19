# Settle up

Settle up tracks money friends owe you for shared expenses, and the paybacks that cleared it.

## What you see

| Area | While someone owes you | When nobody owes you |
|---|---|---|
| **Hero** | **Owed to you**: the total still owed | **Paid back in 2026**: this year's paybacks |
| **Stats** | People · Expenses · Back in 2026 | Owed to you ($0.00) · Expenses · People |
| **Owed** | One card per person, sorted by what they still owe. Each expense on it shows what's left, its date, and a bar with "$X of $Y back". | — |
| **Paid back** | One card per settled expense, newest first. Each card shows the payback total, a bar against the owed share, and a chip per payer. | Same |

The payer's name comes from the payback description. In "Sam Zelle dinner", the words before the payment app give "Sam". If there are none, the expense's **Owed by** is used, and then the description itself.

## What you can do

1. **Record what's owed.** In the + panel, add an expense, turn on **Split with others**, and fill in **People (including me)** or **They owe me**, plus **Owed by**. For example, a $36.00 dinner split 3 ways gives $24.00 owed.
2. **Record a payback.** Add a `reimbursement` and pick the expense in **Pays back**. The list shows only unsettled expenses, closest remaining amount first.
3. **Mark settled.** On an owed expense, click **Mark settled** to stop tracking what's left (for example, it was forgiven or paid in cash). An **Undo** bar stays for 8 seconds.

## Rules

| Rule | Function |
|---|---|
| Left = owed − linked paybacks, never below $0. Overpaying is allowed. | `owedLeft` (`src/lib/settle.ts`) |
| An expense is settled when its paybacks cover the owed share **or** it has a manual `settledAt`. | `isSettled` |
| **Pays back** choices: unsettled only, ranked by how close what's left is to the payback amount, then newest | `rankParents` (`src/lib/parents.ts`) |
| A split rounds down, so you absorb the leftover cent. $10 split 3 ways gives 666 cents owed. | `splitOwed` (`src/lib/money.ts`) |
| Owed must be more than $0 and at most the amount. A split needs 2 or more people. | `parseTxnInput` |
| A payback can't pay back itself. | `save` in `transactions/actions.ts` |
| A payback lowers the month's net spending in the month it arrives. | `totalSpent` |

```mermaid
flowchart TD
  E["Expense with owedCents and owedBy"] --> R["Reimbursement added; Pays back links it (reimbursesId)"]
  R --> SUM["reimbursedCents = sum of linked paybacks"]
  SUM --> Q{"isSettled? paybacks ≥ owed, or settledAt set"}
  Q -- No --> OWED["Owed: card per person, owedLeft shown"]
  Q -- Yes --> PAID["Paid back: card per expense with payer chips"]
  M["Mark settled"] -->|"settledAt = now"| Q
  U["Undo"] -->|"settledAt = null"| Q
```

> [!NOTE]
> Settled is computed, not stored. When the paybacks are deleted, the expense moves back to **Owed** on its own. A manual `settledAt` always wins.

## Keyboard shortcuts

There are no page-specific shortcuts. Use `n` to add a payback from here.
