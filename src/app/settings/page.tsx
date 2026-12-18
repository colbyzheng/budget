import { Suspense } from "react";
import { requireUserId } from "@/lib/session";
import { NotificationsSwitch } from "./notifications-switch";

export const metadata = { title: "Settings · Budget" };

/** The public VAPID key reaches the browser as a prop, read at request time (behind the session check). */
async function Notifications() {
  await requireUserId();
  return <NotificationsSwitch publicKey={process.env.VAPID_PUBLIC_KEY ?? ""} />;
}

export default function SettingsPage() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 pb-24 pt-8 sm:px-6">
      <h1 className="mb-6 text-3xl font-bold tracking-tight">Settings</h1>
      <Suspense fallback={<div className="h-14 animate-pulse rounded-2xl bg-line/50" />}><Notifications /></Suspense>
    </main>
  );
}
