import { headers } from "next/headers";
import { Suspense } from "react";
import { autoAddState, spendAccounts } from "@/db/ingest";
import { requireUserId } from "@/lib/session";
import { AutoAdd } from "./auto-add";
import { NotificationsSwitch } from "./notifications-switch";

export const metadata = { title: "Settings · Budget" };

/** The public VAPID key reaches the browser as a prop, read at request time (behind the session check). */
async function Notifications() {
  await requireUserId();
  return <NotificationsSwitch publicKey={process.env.VAPID_PUBLIC_KEY ?? ""} />;
}

/** Auto-add: the key's last 4 and last event, unmatched and remembered cards, and this site's own address for the Shortcut's URL. */
async function AutoAddSection() {
  const userId = await requireUserId();
  const [{ key, cards, saved }, accounts, h] = await Promise.all([autoAddState(userId), spendAccounts(userId), headers()]);
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  const endpoint = `${h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https")}://${host}/api/ingest`;
  const last = key?.lastEventAt?.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York" }) ?? null;
  return <AutoAdd keyInfo={key && { hint: key.hint, last }} cards={cards} saved={saved} accounts={accounts} endpoint={endpoint} />;
}

export default function SettingsPage() {
  return (
    <main className="mx-auto w-full max-w-[90rem] px-4 pb-24 pt-8 sm:px-6 lg:px-10">
      <h1 className="mb-6 text-3xl font-bold tracking-tight">Settings</h1>
      {/* Settings are short rows: a grid of them, not one row stretched across a wide screen. */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Suspense fallback={<div className="h-14 animate-pulse rounded-2xl bg-line/50" />}><Notifications /></Suspense>
        <Suspense fallback={<div className="h-14 animate-pulse rounded-2xl bg-line/50 md:col-span-2" />}><AutoAddSection /></Suspense>
      </div>
    </main>
  );
}
