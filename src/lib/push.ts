import "server-only";
import { after } from "next/server";
import { sendNotification, WebPushError } from "web-push";
import { deletePushSubscription, listPushSubscriptions } from "@/db/push";
import { claimAlertMonth, getSettings, saveSettings } from "@/db/settings";
import { spendingSums } from "@/db/queries";
import { crossedWarning, WARNING_LINE } from "./alerts";
import { todayLocal } from "./dates";
import { monthRange } from "./filters";
import { formatCents } from "./money";
import { totalSpent } from "./spending";

type MonthNet = { month: string; cents: number };

/** A month's net spending (same numbers as Home), or null if it couldn't be read: then no alert, but the save goes on. */
export function monthNet(userId: string, month = todayLocal().slice(0, 7)): Promise<MonthNet | null> {
  return spendingSums(userId, ...monthRange(month)).then((s) => ({ month, cents: totalSpent(s) }))
    .catch((e) => (console.error("push: month total failed", e), null));
}

/** After a save: if it took the month over $500, push to every device (once per month). Runs after the response (Next's
 *  `after`), so it never slows or fails the save; errors are only logged. */
export function pushIfCrossed(userId: string, before: MonthNet | null) {
  if (before === null) return;
  after(async () => {
    try {
      // Same month as `before`: a save at midnight on the 1st mustn't compare last month with this one.
      const now = await monthNet(userId, before.month);
      if (now === null || !crossedWarning(before.cents, now.cents)) return;
      const { VAPID_PUBLIC_KEY: pub, VAPID_PRIVATE_KEY: priv, VAPID_SUBJECT: subject } = process.env;
      if (!pub || !priv || !subject) return console.error("push: VAPID env vars missing");
      const subs = await listPushSubscriptions(userId);
      if (subs.length === 0) return; // nobody to push to, so don't use up the month
      const previous = (await getSettings(userId))?.lastAlertMonth ?? null;
      if (!(await claimAlertMonth(userId, now.month))) return; // already pushed this month
      const payload = JSON.stringify({ title: `Over ${WARNING_LINE} this month`, body: `You've spent ${formatCents(now.cents)} so far.` });
      const results = await Promise.all(subs.map((s) =>
        sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload,
          { vapidDetails: { subject, publicKey: pub, privateKey: priv }, TTL: 86400 })
          .then(() => true)
          .catch(async (e) => {
            // 404/410: the device unsubscribed or the app was removed, so this row will never work again.
            if (e instanceof WebPushError && (e.statusCode === 404 || e.statusCode === 410)) await deletePushSubscription(userId, s.endpoint);
            else console.error("push: send failed", e);
            return false;
          })));
      // Every send failed: give the month back so a later save can retry.
      if (!results.some(Boolean)) await saveSettings(userId, { lastAlertMonth: previous });
    } catch (e) {
      console.error("push: alert failed", e);
    }
  });
}
