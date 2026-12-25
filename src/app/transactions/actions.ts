"use server";
import { revalidatePath } from "next/cache";
import { bulkUpdate, deleteTransaction as deleteRow, restoreTransaction as restoreRow, type DeletedTxn, insertTransaction, expenseOnSavings, needsReview, ownsPatch, ownsRefs, updateTransaction as updateRow } from "@/db/queries";
import { patchError, type BulkPatch } from "@/lib/bulk";
import { monthNet, pushIfCrossed } from "@/lib/push";
import { requireUserId } from "@/lib/session";
import { parseTxnInput, toFields, type TxnInput } from "@/lib/txn-input";

// The Add panel is on every page, so a write refreshes them all (layout and everything under it).
const refresh = () => revalidatePath("/", "layout");

export type ActionState = { ok: boolean; message: string } | null;

/** Shared by create and edit: who → valid? → yours? → write → refresh. */
async function save(formData: FormData, write: (userId: string, t: TxnInput) => Promise<boolean>, editingId?: string, alert = true, review = false): Promise<ActionState> {
  const userId = await requireUserId();
  const before = alert ? monthNet(userId) : null; // read alongside the checks below, so the $500 alert adds no wait
  const parsed = parseTxnInput(Object.fromEntries([...formData].map(([k, v]) => [k, String(v)])), review);
  if (!parsed.ok) return { ok: false, message: parsed.error };
  if (editingId && parsed.value.reimbursesId === editingId) return { ok: false, message: "A reimbursement can't pay back itself." };
  if (!(await ownsRefs(userId, parsed.value))) return { ok: false, message: "Unknown account, category, or parent." };
  if (await expenseOnSavings(userId, parsed.value, editingId)) return { ok: false, message: "Expenses can't be paid from a savings or investment account. Use a transfer." };
  const start = await before;
  try {
    if (!(await write(userId, parsed.value))) return { ok: false, message: "Transaction not found." };
  } catch (e) {
    console.error("save transaction failed", e);
    return { ok: false, message: "Couldn't save. Check the fields and try again." };
  }
  refresh();
  pushIfCrossed(userId, start);
  return { ok: true, message: "Saved." };
}

export async function createTransaction(_prev: ActionState, formData: FormData) {
  return save(formData, insertTransaction);
}

/** Bound to one id by the edit form: updateTransaction.bind(null, id).
 *  A Review row (auto-added, no category yet) can still have its other fields fixed; picking a category clears the flag. */
export async function updateTransaction(id: string, _prev: ActionState, formData: FormData) {
  const review = await needsReview(await requireUserId(), id);
  return save(formData, (userId, t) => updateRow(userId, id, t), id, true, review);
}

/** Bulk edit from the table. Called directly (not a form), so check the input's shape too. */
export async function bulkEditTransactions(ids: string[], patch: BulkPatch): Promise<ActionState> {
  const userId = await requireUserId();
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > 500 || !ids.every((x) => typeof x === "string"))
    return { ok: false, message: "Select between 1 and 500 transactions." };
  const clean: BulkPatch = {
    accountId: patch?.accountId || undefined,
    categoryId: patch?.categoryId || undefined,
    subcategoryId: patch?.subcategoryId || undefined,
  };
  const err = patchError(clean) ?? ((await ownsPatch(userId, clean)) ? null : "Unknown account or category.")
    ?? (await bulkUpdate(userId, [...new Set(ids)], clean));
  if (err) return { ok: false, message: err };
  refresh();
  return { ok: true, message: `Updated ${new Set(ids).size} transaction(s).` };
}

/** Deletes right away; the table keeps `undo` so the Undo button can put it back (Colby, Dec 4). */
export async function deleteTransaction(id: string): Promise<ActionState & { undo?: DeletedTxn }> {
  const userId = await requireUserId();
  const undo = typeof id === "string" ? await deleteRow(userId, id) : null;
  if (!undo) return { ok: false, message: "Transaction not found." };
  refresh();
  return { ok: true, message: "Deleted.", undo };
}

/** Undo. The browser sends back what delete returned, so it could be altered: run it through the
 *  same checks as a new entry (save), then restore it under its old id. */
export async function undoDelete(d: DeletedTxn): Promise<ActionState> {
  if (typeof d?.row?.id !== "string" || !Array.isArray(d.childIds)) return { ok: false, message: "Nothing to undo." };
  const data = new FormData();
  for (const [k, v] of Object.entries(toFields(d.row))) data.set(k, v);
  const clean = { ...d, childIds: d.childIds.filter((x) => typeof x === "string").slice(0, 500) };
  // No $500 push: Undo puts back spending that was already counted (and alerted) before the delete.
  const result = await save(data, (userId, t) => restoreRow(userId, clean, t), d.row.id, false, d.row.needsReview === true);
  return result?.ok ? { ok: true, message: "Restored." } : result;
}
