"use server";
import { revalidatePath } from "next/cache";
import { addRule, removeRule, ruleMatches } from "@/db/features";
import { requireUserId } from "@/lib/session";

export type RuleState = { ok: boolean; message: string } | null;

/** "SEPTA → Transport": new rows whose description contains the word get the category (when they have none). */
export async function createRule(_prev: RuleState, data: FormData): Promise<RuleState> {
  const userId = await requireUserId();
  const match = String(data.get("match") ?? "").trim().slice(0, 60);
  const categoryId = String(data.get("categoryId") ?? "");
  if (match.length < 2) return { ok: false, message: "Type a word from the description, like SEPTA." };
  if (!(await addRule(userId, match, categoryId))) return { ok: false, message: "Choose a category." };
  revalidatePath("/transactions/rules");
  return { ok: true, message: "" };
}

export async function deleteRule(id: string) {
  await removeRule(await requireUserId(), id);
  revalidatePath("/transactions/rules");
}

/** Live preview while typing a rule: read-only, your rows only. Under 2 letters matches nothing (as createRule refuses it). */
export async function previewRule(match: string) {
  const userId = await requireUserId();
  const m = String(match).trim().slice(0, 60);
  return m.length < 2 ? null : ruleMatches(userId, m);
}
