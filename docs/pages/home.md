# Home

Home shows one month of spending at a glance. Every number is **net**: expenses minus paybacks. Transfers and income never count.

## What you see

| Area | What it shows |
|---|---|
| **$500 banner** | Appears at the top when this month's net spending passes $500. See [The $500 warning](#the-500-warning). |
| **Month picker** | `‹ December 2026 ›`. Click the title to open a year grid with each month's total. |
| **Account chips** | One chip per account that has spending this month. Pick one and every widget recounts for that account alone. |
| **Widget board** | Tiles you can reorder, resize, hide and add back. |

### Widgets

The board starts from `DEFAULT_LAYOUT` in `src/lib/widgets.ts`.

| Widget | Default size | What it shows |
|---|---|---|
| This month | Large | The month's net total, "charged · +back from friends", the change against last month, a strip of categories in color, and one row per category. Category rows show `spent / limit` when a [budget](budgets.md) is set. The limit is hidden while an account chip is on. |
| Pace | Medium | Running total through the month against the average of the last **1M / 3M / 6M / 1Y** (months with data only). Drag across the chart to read any day. **Full view** opens a larger chart. |
| Calendar | Medium | Each day shaded by what you spent. |
| Share by category | Small | Donut of this month's categories. |
| By day of the week | Small | Average spent per weekday over the last three months (`weekdayAverages`). |
| Events | Small | Each event's total and cost per day. |
| Month by month | Large | A bar per month, stacked by category. |

## What you can do

- **Change the month.** Use the arrows, the ←/→ keys or a sideways swipe, or pick from the year grid. The month is kept in `?month=` so you can bookmark it.
- **Focus on one account.** Tap an account chip (`?account=`). Tap it again to go back to all accounts.
- **Open a category.** Click a category row to open `/categories/<id>` for that month. Uncategorized opens Transactions filtered to rows with no category.
- **Customize home.** Click **Customize home**, then:
  - drag a tile to move it, or use the handle with Space and the arrow keys;
  - pick **S**, **M** or **L** to resize it;
  - click **✕** to remove it, or **+ Name** to add it back.

  Then click **Done** to save the layout to your account, **Reset** to go back to the default, or **Cancel** to discard your changes.

> [!TIP]
> Opening the app from the phone's Home Screen icon goes to `/?add=1`, which opens the + panel straight away.

## How it works

- One query (`spendingSums`) loads two years of daily sums. Every widget is cut from that result with `inMonth`, `spendingBy`, `dailySpent` and `cumulativeByDay` in `src/lib/spending.ts`.
- A category can go below $0 in a month when more came back than went out. It then shows in green with a `+`.
- `parseLayout` validates a saved layout. If the layout is unknown or broken, Home uses `DEFAULT_LAYOUT`.

## The $500 warning

| Constant | Value | Defined in |
|---|---|---|
| `MONTHLY_WARNING_CENTS` | `50000` ($500) | `src/lib/alerts.ts` |
| `MONTHLY_BUDGET_CENTS` | `75000` ($750) | `src/lib/alerts.ts` |

The warning shows up in two places:

- **Banner.** Shows while this month's net spending across every account is over $500. It ignores the account chip and the month you're viewing. Clicking **✕** sets a cookie (`spend-banner-dismissed`) that hides the banner for the rest of the day.
- **Push.** Sent to every device that turned on [notifications](settings.md), at most once a month.

```mermaid
flowchart TD
  A["Save: add, edit or import"] --> B["monthNet(): net spent before the save"]
  B --> C["Write the rows"]
  C --> D["after(): runs once the response is sent"]
  D --> E["monthNet(): net spent after the save"]
  E --> F{"crossedWarning(before, after)? before ≤ $500 and after > $500"}
  F -- No --> X["Stop"]
  F -- Yes --> G{"Any push subscriptions?"}
  G -- No --> X
  G -- Yes --> H{"claimAlertMonth(month): first claim this month?"}
  H -- No --> X
  H -- Yes --> I["sendNotification to each device"]
  I --> J{"Every send failed?"}
  J -- Yes --> K["Give the month back (lastAlertMonth = previous)"]
  J -- No --> L["Done"]
  I -. "404 / 410" .-> M["Delete that subscription"]
```

> [!NOTE]
> `claimAlertMonth` is a single conditional upsert on `user_settings.last_alert_month`. If two saves race, only one of them wins the claim. Dipping under $500 and crossing again in the same month does not send a second push. Undo and bulk edit never send a push.

## Keyboard shortcuts

| Key | Action |
|---|---|
| ← / → | Previous or next month |
| `n` | Open the + panel |
| ⌘K / Ctrl+K | Search |
