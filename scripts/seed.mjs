// Seeds Colby's accounts + categories. Safe to re-run: upserts by (user, lower(name)).
// Usage: npm run db:seed   (user = first email in ALLOWED_EMAILS; must have signed in once)
import postgres from "postgres";
import { ACCOUNTS, CATEGORIES, findUserId } from "./db-common.mjs";

const sql = postgres(process.env.DATABASE_URL, { prepare: false, max_pipeline: 1, onnotice: () => {} });
try {
  const u = { id: await findUserId(sql) };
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
