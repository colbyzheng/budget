# Subscriptions

Subscriptions finds charges that repeat monthly, shows what they cost, and tells you what's safe to spend for the rest of the month.

## What you see

| Area | What it shows |
|---|---|
| **Hero** | **A month**: what all your subscriptions cost together |
| **Safe to spend** | "Safe to spend $X left · $Y/day" ("over" in red once past the budget). See [Budgets](budgets.md#how-it-works). |
| **Stats** | **Active** (count) · **Next due** (date) · **A year** (monthly × 12) |
| **Upcoming** | Every subscription in date order, late ones first, with a status of upcoming, due or late |

## What you can do

- **Remove** a subscription the app got wrong. Hover the row, or on a touch screen use the always-visible button, and click **Remove**. It won't be detected again.
- **Add** one the app missed. Click **Add**, then pick from your recent purchases (up to 40 that aren't already listed).

Each override is saved as a pin on the description key (`pinSubscription`). `keep: true` means always a subscription, and `keep: false` means never.

## Rules

Detection is done by `findSubscriptions` in `src/lib/subscriptions.ts`, using the last 12 months of charges.

| Rule | Value |
|---|---|
| Group key | `subKey(description)`: lowercase, letters only, first one or two words. "STREAMCO USA 800-..." and "StreamCo" end up in the same group. |
| Same amount | Within $1 (100 cents) of the charge before |
| About monthly | 25–35 days apart |
| Run length | At least 3 in a row, ending at the newest charge |
| Next charge | The last charge + 1 month |
| Status | **upcoming** if the next charge is after today; **due** if it's up to `GRACE_DAYS` (3) past; **late** after that |
| Pins | A `false` pin always hides the group. A `true` pin always shows it, even with fewer than 3 charges. |

```mermaid
flowchart TD
  C["Expenses from the last year"] --> K["Group by subKey(description)"]
  K --> P{"Pinned?"}
  P -- "keep: false" --> X["Hidden"]
  P -- "keep: true" --> S["Subscription"]
  P -- No pin --> R{"monthlyRun ≥ 3? (25–35 days, within $1)"}
  R -- No --> X
  R -- Yes --> S
  S --> N["next = last + 1 month"]
  N --> ST{"Status vs today"}
  ST --> U["upcoming / due / late"]
```

> [!NOTE]
> Safe to spend counts subscriptions that are still to charge this month and aren't **late**. A late one is probably cancelled.

## Keyboard shortcuts

There are no page-specific shortcuts.
