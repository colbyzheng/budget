"use server";
import { revalidatePath } from "next/cache";
import { insertTransaction, ownsRefs, updateTransaction as updateRow } from "@/db/queries";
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
