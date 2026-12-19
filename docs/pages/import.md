# Import

Import adds transactions from a bank or card CSV export. It skips rows the app already has, so you can import the same file twice without creating duplicates.

## What you see

| Area | What it shows |
|---|---|
| **Account** | The account the file came from |
| **Choose CSV** | Enabled once you pick an account |
| **Preview** | Only the rows that are new. Each one has a tick box, the date, the description, the amount, a **Type** dropdown and a **Category** dropdown. |
| **Add N** | Commits the ticked rows. It reads **N need a category** and is disabled until every ticked expense has one. After a success, a **See transactions** link appears. |

## What you can do

1. Pick the account.
2. Click **Choose CSV** and pick the file you exported from the bank's website.
3. Review the preview. Untick rows you don't want, and fix the type or category.
4. Click **Add N**.

> [!TIP]
> Card payments (descriptions containing "payment", "pymt" or "autopay") start unticked. You log those as a transfer from checking.

## Supported layouts

`parseBankCsv` (`src/lib/bank-import.ts`) finds the header row by its column names. It skips summary lines above the header and rows without a date.

| Layout | Columns used | Sign |
|---|---|---|
| Card export | Posted Date, Payee, Amount | Purchases negative |
| Checking export | Date, Description, Amount | Money out negative |
| Debit/Credit export | Transaction Date, Description, Debit, Credit | Both positive |

Dates can be `MM/DD/YYYY`, `MM/DD/YY` or `YYYY-MM-DD`.

## Rules

| Step | Rule | Function |
|---|---|---|
| Parse | Runs in the browser. Only the parsed rows go to the server, never the file. | `parseBankCsv` |
| Already here? | A bank row matches an app row on the **same account** with the **same amount** within **3 days**. Each app row can match only one bank row, and the closest date wins. Two $2.90 bus fares stay two fares. | `newBankRows` |
| Type | Money out → `expense`. Money in → `reimbursement` if the description matches `venmo`, `zelle`, `cash app`, `paypal`, `payment from` or `refund`; otherwise `income`. | `guessType` |
| Category | A [rule](rules.md) first, then `suggestCategory` from your history, otherwise empty | `categorize`, `suggestCategory` |
| Caps | 2,000 rows per file. Amounts from $0.01 to `MAX_CENTS` ($21,474,836.47). Descriptions cut to 200 characters. | `previewImport`, `commitImport` |
| Dedupe on save | Each row gets `external_id = "csv:" + sha256(account, date, amount, type, description, n)`, where `n` counts identical rows in the file. A unique key on (user, source, external_id) and `ON CONFLICT DO NOTHING` skip rows that were already imported. | `insertImported` |
| Alert | The $500 check runs after the save, as it does for the + panel. | `pushIfCrossed` |

```mermaid
flowchart TD
  U["Choose account + CSV"] --> P["parseBankCsv() in the browser"]
  P -- "null" --> E1["Couldn't find Date and Amount columns"]
  P --> S["previewImport (server)"]
  S --> V["Keep rows with a real date and non-zero cents; max 2,000"]
  V --> N["newBankRows(): drop rows already in the app (same amount, ±3 days)"]
  N --> G["guessType(): expense / income / reimbursement"]
  G --> R["categorize() with your rules, else suggestCategory()"]
  R --> PV["Preview: tick, fix type and category"]
  PV --> C["commitImport (server)"]
  C --> CK{"≤ 2,000 rows, cents in range, expenses have a category, yours?"}
  CK -- No --> E2["Error message"]
  CK -- Yes --> I["insertImported: hashed external_id, ON CONFLICT DO NOTHING"]
  I --> RV["Refresh pages, then pushIfCrossed"]
  RV --> OK["Added N transactions"]
```

| Message | When |
|---|---|
| "Choose an account." | The account isn't yours |
| "No rows with a date and an amount in that file." | Nothing usable was found |
| "Everything in that file is already here." | Every row matched |
| "Every expense needs a category." | A ticked expense has no category |
| "Import up to 2,000 rows at a time." | Too many rows |

## Keyboard shortcuts

There are no page-specific shortcuts.
