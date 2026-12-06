// Reads the downloaded Budgeting .xlsx (kept in ./import/, never committed) into plain sheet rows.
import readXlsxFile from "read-excel-file/node";
import type { SheetRow } from "../../src/lib/sheet-import";

export type TabRow = SheetRow & { tab: string; line: number }; // where it came from, for error messages

/** Every filled row of every month tab. A month tab is one whose header starts Date | Day | Price;
 *  "Sample" is the blank template. Empty template lines (a weekday but no date or price) are skipped. */
export async function readSheetRows(file: string): Promise<TabRow[]> {
  // parseNumber keeps numbers as their exact text ("-13.57"), so money never passes through a float.
  const sheets = await readXlsxFile(file, { parseNumber: (s) => s });
  const rows: TabRow[] = [];
  for (const { sheet, data } of sheets) {
    const [head, ...body] = data;
    if (sheet === "Sample" || head?.[0] !== "Date" || head?.[2] !== "Price") continue;
    body.forEach((cells, i) => {
      const [date, , price, type, form, description] = cells.map(text);
      if (date && price) rows.push({ tab: sheet, line: i + 2, date, price, type, form, description });
    });
  }
  return rows;
}

/** A cell as text. Date cells come back as Date objects: write them the way the sheet shows them (M/D/YYYY). */
function text(cell: unknown): string {
  if (cell instanceof Date) return `${cell.getUTCMonth() + 1}/${cell.getUTCDate()}/${cell.getUTCFullYear()}`;
  return cell == null ? "" : String(cell).trim();
}
