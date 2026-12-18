"use server";
import { revalidatePath } from "next/cache";
import { setPin } from "@/db/features";
import { requireUserId } from "@/lib/session";
import { subKey } from "@/lib/subscriptions";

/** Your override (Colby, Dec 18): keep = always a subscription, not keep = never, null = let the app decide. */
export async function pinSubscription(description: string, keep: boolean | null) {
  const key = subKey(description);
  if (!key) return;
  await setPin(await requireUserId(), key, keep);
  revalidatePath("/subscriptions");
}
