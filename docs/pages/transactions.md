# Transactions

Transactions is where you add, find and fix every row. It shows one month at a time. A search can look through all months.

## What you see

| Area | What it shows |
|---|---|
| **Header** | The month picker, plus four totals for the rows on screen. **Spending** is expenses minus paybacks. **Back** is paybacks, shown only when there are any. **Income** counts income only. The last number is **Transactions**, or **Results** during a search. These totals ignore the tab you pick. |
| **Rules / Import** | Links to [Rules](rules.md) and [Import](import.md). |
| **Tabs** | **All · Out · In · Transfers** (`?flow=`). |
| **Filter chips** | Each filter reads as a sentence, such as "Category is Food". The filters are Account, Type, Category (including **Uncategorized**), Subcategory, Event and Chapter. |
| **Search** | Matches text in the description. A scope button switches between the month on screen and all months. |
| **Table** | One card per day, with a pinned date header showing the day's net. |

## Add a transaction

The **+** button (or `n`) opens the Add panel on any signed-in page.

| Field | Shown for | Rule (`parseTxnInput`, `src/lib/txn-input.ts`) |
|---|---|---|
| Type | All | `expense`, `income`, `transfer` or `reimbursement` |
| Amount | All | Greater than $0 with at most 2 decimals, like `12.50`. Stored as cents. |
| Description | All | Free text. As you type, up to 5 matching recent rows appear. Pick one to copy it. |
| Date | All | Must be a real date. |
| Category | Expense (required), income and payback (optional) | Not allowed on a transfer |
| Subcategory | Same as category | Needs a category |
| Paid with / Into / From | All | Required. **Paid with** hides savings and investment accounts (`SAVING_KINDS`). |
| To | Transfer | Required, and must differ from From |
| Source | Income | Job, Financial aid, Family or Other |
| Pays back | Payback | Links the payback to an expense. Expenses are ranked by `rankParents`: the amount still owed closest to this amount first, then the newest. |
| Event / Chapter | All | Optional. Groups running on the chosen date are listed first. |
| Split with others | Expense | **People (including me)** fills **They owe me** using `splitOwed`, which rounds down so you absorb the leftover cent. Owed must be at most the amount. |

On a phone the panel starts short: amount, description, account and category. Tap **Date, event, split…** to show the rest.

```mermaid
flowchart TD
  A["Open + panel (n)"] --> B["Type amount; category suggested by suggestCategory()"]
  B --> C["Add"]
  C --> D{"Browser check(): date, amount, account, category"}
  D -- Missing --> E["Message under the field; focus jumps to it"]
  D -- OK --> F["createTransaction server action"]
  F --> G{"parseTxnInput: each field allowed for this type?"}
  G -- No --> E2["Error line in the panel"]
  G -- Yes --> H{"ownsRefs: your account, category, parent?"}
  H -- No --> E2
  H -- Yes --> I{"expenseOnSavings?"}
  I -- Yes --> E2
  I -- No --> J["insertTransaction"]
  J --> K["revalidatePath: refresh every page"]
  K --> L["pushIfCrossed: the $500 check"]
  L --> M["Toast; amount and description clear; panel stays open"]
```

> [!TIP]
> After **Add**, the panel stays open and keeps the type, date, account and category. Only the per-receipt fields clear (`PER_RECEIPT`), so you can enter a stack of receipts in a row.

The category suggestion learns only from rows of the same type. It matches the exact description first, then one that starts the same way, and the newest match wins. It needs 3 or more letters. It fills the category only while that field is empty, and never replaces a category you picked.

The clock button in the panel header opens **Recent**. Pick a row there to copy it with today's date. Focus then moves to Amount.

## Edit and delete

| Action | How |
|---|---|
| Edit one field | Click it, then press Enter (or click away) to save, or Escape to cancel. |
| Edit everything | Click **Open** to show the row in a side panel. On a phone, tap the row to open it as a sheet. |
| Delete | Click **✕**. The row is deleted right away, and an **Undo** bar stays for 8 seconds. Undo restores the row and its links, with the same checks as a new entry. |
| Bulk edit | Tick rows, a whole day, or the whole table. Then set the account, category or subcategory and click **Apply**. |

Bulk edit is all-or-nothing (`bulkConflicts`, `src/lib/bulk.ts`). If any row would break a rule, nothing changes. A bulk edit fails when:

- a transfer would end up going from an account to the same account;
- an expense would move onto a savings or investment account;
- a transfer would get a category.

You can edit up to 500 rows at once.

## Search with ⌘K

Press ⌘K (or Ctrl+K), or click **Search** in the top bar. On a phone, tap the round search button.

| Matches | Found in | Opens |
|---|---|---|
| Pages | Browser | The page |
| Accounts | Browser | Transactions filtered to the account |
| Categories | Browser | The category page |
| Events, chapters | Server (2+ characters) | The group page |
| Transactions | Server (2+ characters), newest 8 | That row's month, with the row open (`?open=<id>`) |

## How it works

- Filters live in the address (`parseFilters`, `src/lib/filters.ts`), so you can bookmark or share a view. An account filter matches rows where the account is either From or To.
- Every write follows the same path: validate → check you own the referenced rows → write → refresh every page.

## Keyboard shortcuts

| Key | Action |
|---|---|
| `n` | Open the + panel |
| ⌘K / Ctrl+K | Search and jump |
| `f` | Open the filter menu |
| `/` | Focus the search box |
| ← / → | Previous or next month |
| ↑ / ↓, Enter, Escape | Move through, pick, or close menus and suggestions |
| Enter / Escape | Save or cancel an edit in a cell |
