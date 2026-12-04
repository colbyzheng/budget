# Budget

Personal finance web app replacing Colby's budget Google Sheet. Public resume project.
Read first: `CONTEXT.md` (current status), then `SPEC.md` (what) and `PLAN.md` (milestones).

## Stack
Next.js (App Router) + TypeScript (strict) · Tailwind · Supabase Postgres · Drizzle ORM (migrations
in repo) · Better Auth: Google (allowlist via ALLOWED_EMAILS) + passkey (M6) · Vitest · Playwright · Vercel · GitHub Actions.

## Commands
`npm run dev` · `npm run lint` · `npm run typecheck` · `npm test` · `npm run build` · `npm run db:generate` · `npm run db:migrate` (e2e added in M6)

## Hard rules
- **Never commit real financial data, `.env*`, or secrets.** The repo is public. Seed/demo data is
  generated. The sheet import reads a local export that stays out of git.
- Every table has `user_id`, and Row Level Security is on for all tables.
- Money is **integer cents** everywhere. Never use floats for amounts.
- Never store bank credentials.
- Transfers never count as spending. Reimbursements reduce the linked expense.

## Pairing protocol (Colby learns the logic; Claude writes the code)
Updated Nov 30: Colby practices the *reasoning*, not the syntax (like `/rederive`).
1. Before each non-boilerplate piece, ask Colby 1 Socratic question about its logic (what goes in,
   what rule, which edge case). Let him derive the answer; nudge, don't lecture.
2. Once he has the rule, Claude writes **only that one component** (one function or one UI piece, never several files ahead),
   shows it, then quizzes him on how it works (1 question) before moving on. Every file and UI change goes through this loop.
   Keep code DRY (no repeated blocks). For any piece longer than a few lines, list what *else* it contains
   (types, helpers, comments, test setup, styling): the "fluff" is part of what Colby is learning.
3. **Extreme concision:** every message readable in ~10 seconds. Format: one-line explanation + one
   tiny example + one question. No tables or walls of text unless he asks.
4. Code Colby already wrote (`src/lib/balance.ts`) stays his; don't rewrite it without asking.
5. Boilerplate (config, scaffolding, UI wiring) is Claude's without asking.
6. End each milestone with a 3-line what/why summary and wait for approval.

## Merging
Every merge runs `/merge-pr <n>` per `docs/MERGE_GUARDRAILS.md`: two reviewer subagents (`code-reviewer`,
`blast-radius-reviewer`) that post verdicts on the PR, `review-fixer` auto-applies safe fixes, rebase, and green CI. A hook
(`.claude/hooks/merge-gate.sh`) blocks `gh pr merge` until both verdicts are PASS for the current content.

## Conventions
- Small PRs, short commit messages, only Colby's name on commits (no Claude attribution).
- 1–2 tests per PR on the main behavior. Money logic always gets a test.
- Subagents: start every prompt with "Read ~/Budget/CONTEXT.md first." Update CONTEXT.md at the
  end of each milestone or session.
