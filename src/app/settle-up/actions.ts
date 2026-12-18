"use server";
import { revalidatePath } from "next/cache";
import { setSettled } from "@/db/features";
import { requireUserId } from "@/lib/session";

/** Mark settled (stop chasing what's left), or Undo that. */
export async function settle(id: string, settled: boolean) {
  const ok = await setSettled(await requireUserId(), id, settled);
  revalidatePath("/", "layout"); // the Add panel's "Pays back" list changes too
  return ok;
}
