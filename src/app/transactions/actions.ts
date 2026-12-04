"use server";
import { revalidatePath } from "next/cache";
import { bulkUpdate, deleteTransactions as deleteRows, insertTransaction, ownsPatch, ownsRefs, updateTransaction as updateRow } from "@/db/queries";
import { patchError, type BulkPatch } from "@/lib/bulk";
import { requireUserId } from "@/lib/session";
import { parseTxnInput, type TxnInput } from "@/lib/txn-input";

export type ActionState = { ok: boolean; message: string } | null;

/** Shared by create and edit: who → valid? → yours? → write → refresh. */
async function save(formData: FormData, write: (userId: string, t: TxnInput) => Promise<boolean>, editingId?: string): Promise<ActionState> {
  const userId = await requireUserId();
  const parsed = parseTxnInput(Object.fromEntries([...formData].map(([k, v]) => [k, String(v)])));
  if (!parsed.ok) return { ok: false, message: parsed.error };
  if (editingId && parsed.value.reimbursesId === editingId) return { ok: false, message: "A reimbursement can't pay back itself." };
  if (!(await ownsRefs(userId, parsed.value))) return { ok: false, message: "Unknown account, category, or parent." };
  try {
    if (!(await write(userId, parsed.value))) return { ok: false, message: "Transaction not found." };
  } catch (e) {
    console.error("save transaction failed", e);
    return { ok: false, message: "Couldn't save. Check the fields and try again." };
  }
  revalidatePath("/transactions");
  return { ok: true, message: "Saved." };
}

export async function createTransaction(_prev: ActionState, formData: FormData) {
  return save(formData, insertTransaction);
}

/** Bound to one id by the edit form: updateTransaction.bind(null, id). */
export async function updateTransaction(id: string, _prev: ActionState, formData: FormData) {
  return save(formData, (userId, t) => updateRow(userId, id, t), id);
}

// Table actions are called directly (not through a form), so check the input's shape too.
const badIds = (ids: unknown) =>
  !Array.isArray(ids) || ids.length === 0 || ids.length > 500 || !ids.every((x) => typeof x === "string");
const BAD_IDS: ActionState = { ok: false, message: "Select between 1 and 500 transactions." };

export async function bulkEditTransactions(ids: string[], patch: BulkPatch): Promise<ActionState> {
  const userId = await requireUserId();
  if (badIds(ids)) return BAD_IDS;
  const clean: BulkPatch = {
    accountId: patch?.accountId || undefined,
    categoryId: patch?.categoryId || undefined,
    subcategoryId: patch?.subcategoryId || undefined,
  };
  const err = patchError(clean) ?? ((await ownsPatch(userId, clean)) ? null : "Unknown account or category.")
    ?? (await bulkUpdate(userId, [...new Set(ids)], clean));
  if (err) return { ok: false, message: err };
  revalidatePath("/transactions");
  return { ok: true, message: `Updated ${new Set(ids).size} transaction(s).` };
}

/** Runs after the table's 5-second Undo window (Colby, Dec 4). Only the user's own rows are deleted. */
export async function deleteTransactions(ids: string[]): Promise<ActionState> {
  const userId = await requireUserId();
  if (badIds(ids)) return BAD_IDS;
  const n = await deleteRows(userId, [...new Set(ids)]);
  revalidatePath("/transactions");
  return n ? { ok: true, message: `Deleted ${n} transaction(s).` } : { ok: false, message: "Transaction not found." };
}
