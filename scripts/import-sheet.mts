// M4 sheet import. Usage: npm run db:import -- import/Budgeting.xlsx
// Step 1 (this piece): read and map every row, report problems. Nothing is written yet.
import { mapRow } from "../src/lib/sheet-import";
import { readSheetRows } from "./import/read-sheet";

const file = process.argv[2];
if (!file) throw new Error("Usage: npm run db:import -- import/Budgeting.xlsx");

const rows = await readSheetRows(file);
const mapped = rows.map((r) => ({ r, m: mapRow(r) }));
const errors = mapped.filter((x) => "error" in x.m);
console.log(`${rows.length} rows read from ${new Set(rows.map((r) => r.tab)).size} month tabs, ${errors.length} problem(s).`);
for (const { r, m } of errors) console.log(`  ${r.tab} line ${r.line}: ${"error" in m ? m.error : ""}`);
