"use server";
import { revalidatePath } from "next/cache";
import { deleteKey, dismissCard, forgetCard, resolveCard, saveKey } from "@/db/ingest";
import { deletePushSubscription, type PushKeys, savePushSubscription } from "@/db/push";
import { addPinFailure, getSettings, saveSettings } from "@/db/settings";
import { hashKey, newKey } from "@/lib/ingest-key";
import { hashPin, PIN_LOCK_MS, PIN_TRIES, pinMatches, validPin } from "@/lib/pin";
import { monthNet, pushIfCrossed } from "@/lib/push";
import { requireUserId } from "@/lib/session";
import { parseLayout } from "@/lib/widgets";

export type PinResult = { ok: boolean; message?: string };

export async function hasPin(): Promise<boolean> {
  return !!(await getSettings(await requireUserId()))?.pinHash;
}

/** First time only: there's no PIN yet, so this sets one. Changing it later goes through checkPin first. */
export async function setPin(pin: string): Promise<PinResult> {
  const userId = await requireUserId();
  if (!validPin(pin)) return { ok: false, message: "Use 4 to 8 digits." };
  if ((await getSettings(userId))?.pinHash) return { ok: false, message: "You already have a PIN." };
  await saveSettings(userId, { pinHash: hashPin(pin), pinFailures: 0, pinLockedUntil: null });
  return { ok: true };
}

/** Right PIN → shows amounts. 5 wrong in a row → locked for 5 minutes, so it can't be guessed by trying them all. */
export async function checkPin(pin: string): Promise<PinResult> {
  const userId = await requireUserId();
  const s = await getSettings(userId);
  if (!s?.pinHash) return { ok: false, message: "Set a PIN first." };
  const now = Date.now();
  if (s.pinLockedUntil && s.pinLockedUntil.getTime() > now) {
    const min = Math.ceil((s.pinLockedUntil.getTime() - now) / 60_000);
    return { ok: false, message: `Too many tries. Try again in ${min} min.` };
  }
  if (validPin(pin) && pinMatches(pin, s.pinHash)) {
    await saveSettings(userId, { pinFailures: 0, pinLockedUntil: null });
    return { ok: true };
  }
  const failures = await addPinFailure(userId);
  const locked = failures >= PIN_TRIES;
  if (locked) await saveSettings(userId, { pinFailures: 0, pinLockedUntil: new Date(now + PIN_LOCK_MS) });
  return { ok: false, message: locked ? "Too many tries. Locked for 5 min." : `Wrong PIN. ${PIN_TRIES - failures} tries left.` };
}

/** The home page's widget order and sizes. Checked against the known widgets before saving. */
export async function saveLayout(layout: unknown): Promise<PinResult> {
  const userId = await requireUserId();
  const parsed = parseLayout(layout);
  if (!parsed) return { ok: false, message: "Couldn't save that layout." };
  await saveSettings(userId, { homeLayout: parsed });
  revalidatePath("/");
  return { ok: true };
}

/** The Notifications switch: saves this device's push subscription (or removes it) for the signed-in user. */
export async function savePush(s: PushKeys): Promise<PinResult> {
  const userId = await requireUserId();
  const ok = [s?.endpoint, s?.p256dh, s?.auth].every((v) => typeof v === "string" && v.length > 0 && v.length < 1000)
    && s.endpoint.startsWith("https://");
  if (!ok) return { ok: false, message: "Couldn't turn on notifications." };
  await savePushSubscription(userId, { endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth });
  return { ok: true };
}

export async function removePush(endpoint: string): Promise<PinResult> {
  if (typeof endpoint !== "string") return { ok: false };
  await deletePushSubscription(await requireUserId(), endpoint);
  return { ok: true };
}

/** Auto-add: makes the key the iPhone's Shortcut signs in with. Returned once, here; only its hash is kept,
 *  so it can't be shown again. Making another replaces it. */
export async function createIngestKey(): Promise<{ key: string }> {
  const userId = await requireUserId();
  const key = newKey();
  await saveKey(userId, hashKey(key), key.slice(-4));
  revalidatePath("/settings");
  return { key };
}

export async function revokeIngestKey(): Promise<PinResult> {
  await deleteKey(await requireUserId());
  revalidatePath("/settings");
  return { ok: true };
}

/** "This card is that account": remembered, and the purchases that were waiting on it go in (counted like any add). */
export async function assignCard(card: string, accountId: string): Promise<PinResult> {
  const userId = await requireUserId();
  if (typeof card !== "string" || typeof accountId !== "string" || !card.trim() || card.length > 80) return { ok: false, message: "Choose an account." };
  const before = await monthNet(userId);
  let added: number | null;
  try {
    added = await resolveCard(userId, card, accountId);
  } catch (e) {
    console.error("assign card failed", e);
    return { ok: false, message: "Couldn't add those. Try again." };
  }
  if (added === null) return { ok: false, message: "Choose an account." };
  revalidatePath("/", "layout");
  pushIfCrossed(userId, before);
  return { ok: true, message: `Added ${added} transaction${added === 1 ? "" : "s"}.` };
}

const cardName = (card: unknown): card is string => typeof card === "string" && !!card.trim() && card.length <= 80;

/** Dismiss an unmatched card: its waiting purchases are deleted (they were never counted). */
export async function dismissWaiting(card: string): Promise<PinResult> {
  const userId = await requireUserId();
  if (!cardName(card)) return { ok: false };
  await dismissCard(userId, card);
  revalidatePath("/settings");
  return { ok: true, message: "Dismissed." };
}

/** Remove a remembered card → account answer. */
export async function removeCard(card: string): Promise<PinResult> {
  const userId = await requireUserId();
  if (!cardName(card)) return { ok: false };
  await forgetCard(userId, card);
  revalidatePath("/settings");
  return { ok: true, message: "Removed." };
}
