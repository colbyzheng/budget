# Budget — Agent Context
_Last updated: 2026-12-24_

**Read this first.** It's a short briefing for any agent working in `~/Budget`. For detail, see
`SPEC.md` (product), `PLAN.md` (milestones), and `CLAUDE.md` (rules).

## Summary
Colby is replacing his Google Sheet budget tracker with a single-user Next.js + Supabase web app
(public repo, with a read-only demo user for recruiters). v1 = manual entry + dashboard + history
import. v2 = automatic bank sync.

## Status
- **Active:** M6 polish. Not built yet: passkey sign-in, demo user + seed data, data export, README screenshots, Playwright smoke test, final app name.
- **Shipped:** M1–M5 (M5 in #14), then follow-ups and UI polish (#16, #17), the $750 budget and safe to spend (#18), settle-up (#20), docs (#21, #22, #26), and iPhone fit with a bottom tab bar (#24, #25). Pages are described in `docs/guide.md`. Live at https://budget-jade-ten-44.vercel.app; `main` auto-deploys. Repo public with branch protection.
- **Auto-add (M12, Dec 24):** Apple Pay purchases post from an iPhone Shortcut to `POST /api/ingest` and land in Transactions; rows no rule can categorize get a Review flag and show in Home's Review list. Migration 0008 (three `ingest_*` tables, `transaction.needs_review`, looser `expense_has_category` check) was applied to the live DB on Dec 24, 2026. Next: alert texts for Venmo/Zelle, then Teller.
- **Import (Dec 14):** 450 rows from 9 month tabs are in the live DB (`source = import`), and all 70 monthly category totals matched the sheet. They landed with 324 rows on "Credit (unspecified)" for Colby to reassign.
- **Open follow-up issues:** #3, #4, #7, #9, #11, #12.
- **Done:** product and plan grilling (all decisions are in SPEC.md).
- **Working mode:** Claude orchestrates and Colby decides the logic rules (CLAUDE.md). Colby wrote `src/lib/balance.ts`.
- **Known drift:** live DB has RLS on all 13 tables, but migration 0000 doesn't enable it on the 4 Better Auth tables. Add a migration before any fresh rebuild.
- **Open questions:** v2 sync provider (Teller / Plaid / iOS Shortcuts / CSV / Gmail); real app name before M6.

## Key decisions cheat-sheet
- Accounts: CapOne Savor, BofA Unlimited Cash (credit); BofA checking; Cash; Apple Cash; Venmo; WBL
  (ClinCard prepaid); Pibank HYSA; Fidelity brokerage + Roth IRA; legacy "Credit (unspecified)".
- Transaction types: expense / income / transfer / reimbursement (linked to the original expense).
- Card payoff and investing deposits = transfers, never spending.
- Money = integer cents. `user_id` + RLS on every table. No real data or secrets in git.
- Categories: Food, Transport, Event/Tickets, Purchases, Fun, Subscriptions, Gifts, plus subcats and tags.
- Alerts: a Home banner and one push per month, when net spending first crosses $500. Monthly budget is $750.

## Rules for subagents
- Colby may have claimed a piece to write himself. **Do not write or rewrite code he claimed.**
  Return findings and suggestions, not rewrites.
- Follow CLAUDE.md hard rules. Keep reports short.

## File map
- Docs: `SPEC.md`, `PLAN.md`, `CLAUDE.md`, `CONTEXT.md`, `README.md`
- `src/db/`: `index.ts` (Drizzle client), `schema.ts` (barrel), `auth-schema.ts` (Better Auth tables), `app-schema.ts` (9 app tables + check rules). Migrations in `drizzle/`.
- `src/app/transactions/`: `page.tsx` (filters + table), `transaction-table.tsx` (click-to-edit cells, ⋯ full edit, ✕ delete + Undo, bulk bar), `entry-form.tsx` (add + edit mode), `filter-bar.tsx` (filters in the URL), `modal.tsx`, `ui.ts`, `actions.ts` (every write: validate → ownership → write → refresh all pages). `src/app/add-panel.tsx`: + / `n` panel in the root layout when signed in · `src/db/queries.ts` (all queries take userId) · `src/lib/{money,txn-input,parents,bulk,filters,suggest,dates,session,app-icon}.ts` · `src/app/{manifest,icon,apple-icon}.ts(x)` · `public/sw.js` (push + offline fallback), `public/offline.html`
- `src/lib/balance.ts` (Colby's; account balance from transactions) · `scripts/seed.mjs` (`npm run db:seed`, idempotent upsert of accounts + categories) · `scripts/db-common.mjs` (account list + user lookup, shared)
- Import: `src/lib/sheet-import.ts` (row → transaction rules, ids, totals; + test) · `scripts/import/{read-sheet,write-rows}.ts` · `scripts/import-sheet.mts` (`npm run db:import -- import/Budgeting.xlsx [--write]`; dry run by default; re-runs skip rows by import id, so a row edited in the sheet would import again: fix rows in the app). The .xlsx lives in `import/`, gitignored.
- Auto-add: `src/app/api/ingest/route.ts` (the endpoint: its own Bearer key, no session; the only public API path in `src/proxy.ts`) · `src/lib/ingest.ts` (pure rules: amount, card → account, repeats, event → transaction; + test) · `src/lib/ingest-key.ts` (key + hash) · `src/db/ingest.ts` (key, events, card answers, Review rows; queries inside its transactions run one at a time) · `src/app/settings/auto-add.tsx` (key, unmatched and remembered cards, iPhone setup) · `src/app/dashboard/review-list.tsx` · tables `ingest_token`, `ingest_card`, `ingest_event` in `app-schema.ts`
- `src/lib/auth.ts` (Better Auth server; allowlist hook), `auth-client.ts`, `allowlist.ts` (+ test)
- `src/proxy.ts`: redirects signed-out visitors to `/sign-in` (Next 16 renamed middleware → proxy)
- `src/app/tab-bar.tsx` (phone tab bar + More sheet) · `src/app/nav.ts` (page lists + `mainTab`, shared by top bar and tab bar)
- `src/app/phone-shell.tsx` (phone page transitions + each page's scroll place) · `swipe.tsx` (phone swipe rows with dots) · `back-link.tsx` ("‹ Events" link)
- `src/app/`: `(home)/page.tsx` (home; session behind Suspense), `skeletons.tsx` (loading shells), `error.tsx` (error screen), `sign-in/`, `api/auth/[...all]/`
- `.github/workflows/ci.yml`: lint, typecheck, test, build
- `docs/MERGE_GUARDRAILS.md` + `.claude/agents/{code-reviewer,blast-radius-reviewer}.md` + `.claude/hooks/merge-gate.sh`: the merge process and its enforcement
- Next 16 note: `cacheComponents` is on, so session/DB reads must sit behind `<Suspense>`. Read `node_modules/next/dist/docs/` before writing Next code (see AGENTS.md).

## Commands
See CLAUDE.md. Env vars: `.env.example` → `.env.local`.
- Settle up auto-settles when paybacks cover `owed_cents`; a manual `settledAt` overrides it.
