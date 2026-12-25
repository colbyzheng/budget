# Budget — Product Spec

Personal finance web app replacing Colby's Google Sheet budget tracker (April–Nov 2026).
v1 matches and extends the sheet with manual entry. v2 adds automatic transaction sync.
Doubles as a public resume project.

## Users and access
- Single real user (Colby). Sign-in: **Google** (only his email is allowed) and **passkey**.
- **Demo user**: a read-only account seeded with fake data, reached via a "Try demo" button.
- Every table has a `user_id`. The app scopes every query to the signed-in user (`where user_id = me`).
  RLS is on with no policies, so only the app's server connection can read tables (Supabase's Data API is locked out).

## Accounts
| Account | Kind | v1 balance source |
|---|---|---|
| Capital One Savor | credit card | computed from transactions |
| BofA Unlimited Cash Rewards | credit card | computed |
| BofA checking (debit card) | checking | computed |
| Cash | cash | computed |
| Apple Cash | wallet | computed |
| Venmo | wallet | computed (when the balance is short, Venmo pulls the rest from BofA Checking: log that as a transfer) |
| WBL (Wharton Behavioral Lab, ClinCard prepaid) | prepaid | computed |
| Pibank HYSA | savings | manual snapshots + transfers |
| Fidelity brokerage | investment | manual snapshots |
| Fidelity Roth IRA | investment | manual snapshots |
| Credit (unspecified) | legacy | historic sheet rows; reassigned by hand |

## Transactions
- Fields: date, amount (integer cents), type, account, category, subcategory, tags, description,
  `source` (manual / import / sync), `external_id` (for sync dedupe later).
- Amounts are always positive; `type` gives the direction. A transfer is one row with `account_id` → `to_account_id`.
- An expense can carry `owed_cents` + `owed_by` (someone owes you part of it). Who owes me = owed minus linked reimbursements, never below $0 (overpaying is allowed and counts as goodwill).
- **Types**
  - `expense`: counts toward spending.
  - `income`: has a source (Job, Financial aid, Family, Other).
  - `transfer`: between your own accounts. Covers card payoff, HYSA/brokerage/Roth deposits, and moving cash around. Never counts as spending.
  - `reimbursement`: money back from someone, linked to the original expense, which reduces that expense's net amount.
- Card spending counts at the swipe. Paying the card bill is a transfer.
- Investing deposits are transfers, shown as a separate "saved/invested this month" figure.

## Categories
Food, Transport, Event/Tickets, Purchases, Fun, Subscriptions, Gifts (the old "Investing" category becomes transfers).
Editable subcategories (e.g. Food → Groceries / Dining / Boba) and free-form tags (#trip-sf).

## Features (v1)
- **Entry:** a desktop form (dropdowns + text boxes) and an editable table with multi-select bulk edit (e.g. reassigning an account). A phone quick-add screen auto-suggests the category from past descriptions. Online-only.
- **Budgets:** monthly limits per category with progress bars.
  - No rollover.
  - Reimbursements reduce spending.
  - Transfers are excluded.
- **Spending alerts:** a Home banner and one push per month, when net spending first crosses $500. Monthly budget is $750. Uses web push, and on iPhone the app must be installed to the Home Screen.
- **Dashboard**
  - Sheet parity: monthly totals by category and by account, total excluding investing.
  - Per-category breakdown, trends across months, charts.
  - Income vs spending and savings rate.
  - Account balances and net worth over time.
  - "Who owes me" (unpaid reimbursements).
- **History import:** one-time import of the sheet's April–Dec 2026 tabs.
  - "Credit" rows go to the legacy account.
  - Positive Zelle rows become unlinked reimbursements.
- **Export:** CSV/JSON of all data.
- **PWA:** installable on the phone.

## v2
- Automatic sync. Candidates:
  - Teller.io (free tier, CapOne + BofA)
  - Plaid trial
  - iOS Shortcuts Wallet trigger (covers Apple Cash)
  - CSV import
  - Gmail alert parsing
- **Auto-add (rules, Dec 24):** an iPhone Shortcut posts each Apple Pay tap (amount, merchant, card).
  - The row counts right away, like a manual add. If no Rule gives it a category, it goes in with a
    Review flag until one is picked.
  - The card's name finds the account. If the name is unknown, the app asks once and remembers the answer.
  - The same card, merchant and amount within a minute is one purchase.
  - CSV import skips a bank row when the app already has the same account and amount within 3 days.
  - Money in follows `guessType` (payback or income), as in CSV import.
- Auto-mirror to the Google Sheet.
- Offline entry queue.
- Budget rollover.

## Non-goals
Multiple real users, holdings/stock-level tracking, storing bank credentials, mobile native app.
