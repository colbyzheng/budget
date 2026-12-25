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

## Working mode (Colby decides the logic; Claude runs the work)
Claude is the project manager and orchestrator. Colby practices the *reasoning*, not the syntax (like `/rederive`).
1. Before non-boilerplate work, ask Colby for the logic rules it needs (what goes in, what rule, which edge case).
   Ask them in one batch, each with a "My pick". Let him decide; nudge, don't lecture.
2. Then plan and split the work. Sizeable, independent pieces go to subagents: coders, reviewers, UI testers, and
   "customers" who use the site like a user. Work directly when a piece takes only a handful of tool calls.
3. Agents share one standup file, `~/Budget/.claude/standup.md` (gitignored; never put real financial data in it): read it before
   starting, update it when done. Check their results before reporting to Colby.
4. Keep code DRY (no repeated blocks). When reporting a piece longer than a few lines, list what *else* it contains
   (types, helpers, comments, test setup, styling): the "fluff" is part of what Colby is learning.
5. **Extreme concision in chat with Colby:** short, plain messages, with a tiny example where it helps. No tables or
   walls of text unless he asks. Write docs, PR text and reports for their own readers.
6. Code Colby already wrote (`src/lib/balance.ts`) stays his; don't rewrite it without asking.
7. Boilerplate (config, scaffolding, UI wiring) needs no questions first.
8. End each milestone with a 3-line what/why summary and wait for approval.

## Merging
Every merge runs `/merge-pr <n>` per `docs/MERGE_GUARDRAILS.md`: two reviewer subagents (`code-reviewer`,
`blast-radius-reviewer`) that post verdicts on the PR, `review-fixer` auto-applies safe fixes, rebase, and green CI. A hook
(`.claude/hooks/merge-gate.sh`) blocks `gh pr merge` until both verdicts are PASS for the current content.

## Conventions
- Small PRs, short commit messages, only Colby's name on commits (no Claude attribution).
- 1–2 tests per PR on the main behavior. Money logic always gets a test.
- Subagents: start every prompt with "Read ~/Budget/CONTEXT.md first.", unless the agent's own definition already
  says to read it (the `/merge-pr` agents do). Update CONTEXT.md at the end of each milestone or session.
