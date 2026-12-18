// M4 sheet import. Usage: npm run db:import -- import/Budgeting.xlsx [--write]
// Without --write it's a dry run: read and map every row, check each tab against the sheet's own totals.
import postgres from "postgres";
import { categoryTotals, importIds, mapRow, toCents } from "../src/lib/sheet-import";
import { findUserId } from "./db-common.mjs";
import { readSheet } from "./import/read-sheet";
import { writeRows } from "./import/write-rows";

const [file, flag] = process.argv.slice(2);
if (!file) throw new Error("Usage: npm run db:import -- import/Budgeting.xlsx [--write]");

const { rows, totals } = await readSheet(file);
const mapped = rows.map((r) => ({ r, m: mapRow(r) }));
const errors = mapped.filter((x) => "error" in x.m);
console.log(`${rows.length} rows read from ${new Set(rows.map((r) => r.tab)).size} month tabs, ${errors.length} problem(s).`);
for (const { r, m } of errors) console.log(`  ${r.tab} line ${r.line}: ${"error" in m ? m.error : ""}`);

// Our sum per tab and column must equal the sheet's (a cent off is allowed where a row was rounded).
const ok = mapped.flatMap(({ r, m }) => ("error" in m ? [] : [{ tab: r.tab, m }]));
const byTab = Map.groupBy(ok, (x) => x.tab);
const mismatches = totals.flatMap(({ tab, column, price }) => {
  const ours = categoryTotals((byTab.get(tab) ?? []).map((x) => x.m)).get(column) ?? 0;
  const theirs = toCents(price);
  const sheet = theirs ? (theirs.negative ? -theirs.cents : theirs.cents) : NaN;
  return Math.abs(ours - sheet) > 1 ? [`  ${tab} ${column}: sheet ${sheet / 100}, import ${ours / 100}`] : [];
});
console.log(`${totals.length} sheet totals checked, ${mismatches.length} mismatch(es).`);
mismatches.forEach((x) => console.log(x));

const rounded = ok.filter((x) => x.m.rounded);
console.log(`${rounded.length} row(s) rounded to the cent:`);
rounded.forEach(({ tab, m }) => console.log(`  ${tab} ${m.date}: now ${m.amountCents / 100}`));
const unspecified = ok.filter((x) => x.m.account === "Credit (unspecified)").length;
console.log(`${unspecified} row(s) on "Credit (unspecified)", to reassign to a card in the app.`);

// Writes only when every row mapped and every total matched.
if (flag !== "--write") process.exit(0);
if (errors.length || mismatches.length) throw new Error("Not writing: fix the problems above first.");
const sql = postgres(process.env.DATABASE_URL!, { prepare: false, max_pipeline: 1, onnotice: () => {} });
try {
  const rowsOut = ok.map((x) => x.m);
  const result = await writeRows(sql, await findUserId(sql), rowsOut, importIds(rowsOut));
  result.created.forEach((c) => console.log(`created ${c}`));
  console.log(`${result.added} added, ${result.skipped} already there.`);
} finally {
  await sql.end();
}
