// Reads the downloaded Budgeting .xlsx (kept in ./import/, never committed) into plain sheet rows.
import readXlsxFile from "read-excel-file/node";
import type { SheetRow } from "../../src/lib/sheet-import";

export type TabRow = SheetRow & { tab: string; line: number }; // where it came from, for error messages

export type SheetTotal = { tab: string; column: string; price: string }; // the tab's own "Food | -97.59" summary

/** Every filled row of every month tab. A month tab is one whose header starts Date | Day | Price;
 *  "Sample" is the blank template. Skips empty template lines (a weekday but no date or price) and weekly totals. */
export async function readSheet(file: string): Promise<{ rows: TabRow[]; totals: SheetTotal[] }> {
  // parseNumber keeps numbers as their exact text ("-13.57"), so money never passes through a float.
  const sheets = await readXlsxFile(file, { parseNumber: (s) => s });
  const rows: TabRow[] = [];
  const totals: SheetTotal[] = [];
  for (const { sheet, data } of sheets) {
    const [head, ...body] = data;
    if (sheet === "Sample" || head?.[0] !== "Date" || head?.[2] !== "Price") continue;
    body.forEach((cells, i) => {
      const [date, , price, type, form, description, , column, total] = cells.map(text);
      // Columns H:I hold the sheet's per-category totals for the month.
      if (column && !column.startsWith("Total") && total) totals.push({ tab: sheet, column, price: total });
      // "W1: -$203.29" lines at the bottom are the sheet's own weekly totals, not transactions.
      if (date && price && !/^W\d+:/.test(date)) rows.push({ tab: sheet, line: i + 2, date, price, type, form, description });
    });
  }
  return { rows, totals };
}

/** A cell as text. Date cells come back as Date objects: write them the way the sheet shows them (M/D/YYYY). */
function text(cell: unknown): string {
  if (cell instanceof Date) return `${cell.getUTCMonth() + 1}/${cell.getUTCDate()}/${cell.getUTCFullYear()}`;
  return cell == null ? "" : String(cell).trim();
}
