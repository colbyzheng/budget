"use server";
import { revalidatePath } from "next/cache";
import { insertTransaction, ownsRefs } from "@/db/queries";
import { requireUserId } from "@/lib/session";
import { parseTxnInput } from "@/lib/txn-input";

export type ActionState = { ok: boolean; message: string } | null;

/** Runs on the server when the entry form is submitted: who → valid? → yours? → save → refresh. */
export async function createTransaction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const userId = await requireUserId();
  const fields = Object.fromEntries([...formData].map(([k, v]) => [k, String(v)]));
  const parsed = parseTxnInput(fields);
  if (!parsed.ok) return { ok: false, message: parsed.error };
  if (!(await ownsRefs(userId, parsed.value))) return { ok: false, message: "Unknown account, category, or parent." };
  try {
    await insertTransaction(userId, parsed.value);
  } catch (e) {
    console.error("insert transaction failed", e);
    return { ok: false, message: "Couldn't save. Check the fields and try again." };
  }
  revalidatePath("/transactions");
  return { ok: true, message: "Saved." };
}
