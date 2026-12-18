"use server";
import { revalidatePath } from "next/cache";
import { ownsAccount, upsertSnapshot } from "@/db/balances";
import { parseCents } from "@/lib/money";
import { requireUserId } from "@/lib/session";

export type SnapState = { ok: boolean; message: string } | null;

/** "My Savor balance is $212.40 today": the app starts counting from this number. */
export async function setBalance(_prev: SnapState, data: FormData): Promise<SnapState> {
  const userId = await requireUserId();
  const accountId = String(data.get("accountId") ?? ""), date = String(data.get("date") ?? "");
  const raw = String(data.get("balance") ?? "").trim();
  const cents = raw === "0" ? 0 : parseCents(raw);
  if (!accountId || !(await ownsAccount(userId, accountId))) return { ok: false, message: "Choose an account." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false, message: "Pick a date." };
  if (cents == null) return { ok: false, message: "Enter the balance, like 1250.00 (for a card, what you owe)." };
  await upsertSnapshot(userId, { accountId, date, balanceCents: cents });
  revalidatePath("/balances");
  return { ok: true, message: "Saved. Balances count from here." };
}
