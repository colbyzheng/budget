// Writes mapped sheet rows to the database (Colby, Dec 13): all or nothing, missing names created, re-runs skip.
import type postgres from "postgres";
import { appCategory, type MappedRow } from "../../src/lib/sheet-import";
import { ACCOUNTS } from "../db-common.mjs";

type Tx = postgres.TransactionSql;
const KIND = new Map(ACCOUNTS.map(([name, kind]) => [name, kind]));

/** Inserts every row in one transaction; a row whose import id is already there is skipped. */
export async function writeRows(sql: postgres.Sql, userId: string, rows: MappedRow[], ids: string[]) {
  return sql.begin(async (tx) => {
    const accountNames = rows.flatMap((r) => (r.toAccount ? [r.account, r.toAccount] : [r.account]));
    const created = [
      ...(await ensure(tx, userId, "money_account", accountNames)),
      ...(await ensure(tx, userId, "category", rows.flatMap((r) => (r.category ? [appCategory(r.category)] : [])))),
    ];
    const account = await idsByName(tx, userId, "money_account");
    const category = await idsByName(tx, userId, "category");
    const values = rows.map((r, i) => ({
      id: crypto.randomUUID(),
      user_id: userId,
      date: r.date,
      amount_cents: r.amountCents,
      type: r.type,
      account_id: account.get(r.account.toLowerCase())!,
      to_account_id: r.toAccount ? account.get(r.toAccount.toLowerCase())! : null,
      category_id: r.category ? category.get(appCategory(r.category).toLowerCase())! : null,
      income_source: r.incomeSource,
      description: r.description,
      source: "import",
      external_id: ids[i],
    }));
    const added = values.length
      ? await tx`insert into "transaction" ${tx(values)}
          on conflict (user_id, source, external_id) do nothing returning id`
      : [];
    return { created, added: added.length, skipped: rows.length - added.length };
  });
}

/** Adds any of these names the user doesn't have yet; returns the ones it added. */
async function ensure(tx: Tx, userId: string, table: "money_account" | "category", names: string[]) {
  const added: string[] = [];
  for (const name of new Set(names)) {
    const kind = table === "money_account" ? KIND.get(name) : undefined;
    if (table === "money_account" && !kind) throw new Error(`No kind known for account "${name}"`);
    const row = { id: crypto.randomUUID(), user_id: userId, name, ...(kind && { kind }) };
    const res = await tx`insert into ${tx(table)} ${tx(row)} on conflict (user_id, lower(name)) do nothing returning name`;
    added.push(...res.map((r) => `${table === "category" ? "category" : "account"} ${r.name}`));
  }
  return added;
}

/** lower(name) → id for the user's accounts or categories. */
async function idsByName(tx: Tx, userId: string, table: "money_account" | "category") {
  const res = await tx`select id, lower(name) as name from ${tx(table)} where user_id = ${userId}`;
  return new Map(res.map((r) => [r.name as string, r.id as string]));
}
