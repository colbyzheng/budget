"use server";
import { revalidatePath } from "next/cache";
import { appRowsFor, insertImported, listRules, ownsAccountAndCategories, type ImportRow } from "@/db/features";
import { getEntryOptions } from "@/db/queries";
import { guessType, newBankRows, type BankRow } from "@/lib/bank-import";
import { MAX_CENTS } from "@/lib/money";
import { monthNet, pushIfCrossed } from "@/lib/push";
import { categorize } from "@/lib/rules";
import { requireUserId } from "@/lib/session";
import { suggestCategory } from "@/lib/suggest";

export type Preview = BankRow & { type: ImportRow["type"]; categoryId: string | null; pick: boolean };
const shift = (d: string, n: number) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const isDate = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d));

/** Which rows of the file are new (Colby's match rule), each with a guessed type and category:
 *  money out = an expense; money in = income unless it looks like a payback (guessType). Card payments start unticked (they're logged from Checking). */
export async function previewImport(accountId: string, rows: BankRow[]): Promise<Preview[] | { error: string }> {
  const userId = await requireUserId();
  if (!(await ownsAccountAndCategories(userId, accountId, []))) return { error: "Choose an account." };
  const clean = rows.filter((r) => isDate(r.date) && Number.isInteger(r.cents) && r.cents !== 0).slice(0, 2000);
  if (!clean.length) return { error: "No rows with a date and an amount in that file." };
  const dates = clean.map((r) => r.date).sort();
  const [app, rules, { history }] = await Promise.all([
    appRowsFor(userId, accountId, shift(dates[0], -3), shift(dates.at(-1)!, 3)), listRules(userId), getEntryOptions(userId)]);
  return newBankRows(clean, app).map((r) => {
    const type = guessType(r);
    const c = categorize({ description: r.description, categoryId: null }, rules);
    const guess = c.categoryId ?? suggestCategory(type, r.description, history)?.categoryId ?? null;
    return { ...r, description: r.description.slice(0, 200), type, categoryId: guess, pick: type === "reimbursement" || !/payment|pymt|autopay/i.test(r.description) };
  });
}

/** Adds the ticked rows. Same checks as the form: yours, expenses have a category, real dates and amounts. */
export async function commitImport(accountId: string, rows: ImportRow[]): Promise<{ ok: boolean; message: string }> {
  const userId = await requireUserId();
  const before = monthNet(userId); // read alongside the checks, so the $500 alert adds no wait
  if (rows.length > 2000) return { ok: false, message: "Import up to 2,000 rows at a time." };
  if (rows.some((r) => !Number.isInteger(r.amountCents) || r.amountCents <= 0 || r.amountCents > MAX_CENTS))
    return { ok: false, message: "Amounts must be between $0.01 and $21,474,836.47." };
  const valid = rows.every((r) => isDate(r.date) && ["expense", "income", "reimbursement"].includes(r.type) && (r.type !== "expense" || r.categoryId));
  if (!valid) return { ok: false, message: "Every expense needs a category." };
  if (!(await ownsAccountAndCategories(userId, accountId, rows.flatMap((r) => (r.categoryId ? [r.categoryId] : [])))))
    return { ok: false, message: "Unknown account or category." };
  const start = await before;
  let n: number;
  try {
    n = await insertImported(userId, accountId, rows.map((r) => ({ ...r, description: r.description.slice(0, 200) })));
  } catch {
    return { ok: false, message: "Couldn't save those rows." };
  }
  revalidatePath("/", "layout");
  pushIfCrossed(userId, start);
  return { ok: true, message: `Added ${n} transaction${n === 1 ? "" : "s"}.` };
}
