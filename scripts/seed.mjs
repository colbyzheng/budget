// Seeds Colby's accounts + categories. Safe to re-run: upserts by (user, lower(name)).
// Usage: npm run db:seed   (user = first email in ALLOWED_EMAILS; must have signed in once)
import postgres from "postgres";

const ACCOUNTS = [
  ["Capital One Savor", "credit"],
  ["BofA Unlimited Cash Rewards", "credit"],
  ["BofA Checking", "checking"],
  ["Cash", "cash"],
  ["Apple Cash", "wallet"],
  ["WBL (ClinCard)", "prepaid"],
  ["Pibank HYSA", "savings"],
  ["Fidelity Brokerage", "investment"],
  ["Fidelity Roth IRA", "investment"],
  ["Credit (unspecified)", "legacy"],
];
const CATEGORIES = ["Food", "Transport", "Event/Tickets", "Purchases", "Fun", "Subscriptions", "Gifts"];

const email = (process.env.ALLOWED_EMAILS ?? "").split(",")[0].trim().toLowerCase();
const sql = postgres(process.env.DATABASE_URL, { prepare: false, onnotice: () => {} });
try {
  const [u] = await sql`select id from "user" where lower(email) = ${email}`;
  if (!u) throw new Error("User not found. Sign in once first, then re-run.");
  await sql.begin(async (tx) => {
    for (const [name, kind] of ACCOUNTS) {
      await tx`insert into money_account (id, user_id, name, kind)
        values (${crypto.randomUUID()}, ${u.id}, ${name}, ${kind})
        on conflict (user_id, lower(name)) do update set kind = excluded.kind, updated_at = now()`;
    }
    for (const name of CATEGORIES) {
      await tx`insert into category (id, user_id, name)
        values (${crypto.randomUUID()}, ${u.id}, ${name})
        on conflict (user_id, lower(name)) do update set name = excluded.name, updated_at = now()`;
    }
  });
  const [{ a }] = await sql`select count(*)::int a from money_account where user_id = ${u.id}`;
  const [{ c }] = await sql`select count(*)::int c from category where user_id = ${u.id}`;
  console.log(`seeded: ${a} accounts, ${c} categories`);
} finally {
  await sql.end();
}
