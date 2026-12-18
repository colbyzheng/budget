"use client";
import { useEffect, useState } from "react";
import { WARNING_LINE } from "@/lib/alerts";
import { removePush, savePush } from "./actions";

type State = "loading" | "off" | "on" | "busy" | "blocked" | "unsupported";

// Safari wants the VAPID key as bytes, not the base64url string Chrome also takes.
const bytes = (b64url: string) => Uint8Array.from(atob(b64url.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

// Push needs a service worker; on iPhone it only exists in the app opened from the Home Screen.
const supported = () => typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const worker = () => navigator.serviceWorker.register("/sw.js").then(() => navigator.serviceWorker.ready);

// No captions (Colby): a disabled switch plus one word says why it can't flip.
const STATUS: Partial<Record<State, string>> = { blocked: "Blocked", unsupported: "Unavailable" };

/** The $500 alert switch for this device. Only asks for permission when you flip it on (iOS requires a tap). */
export function NotificationsSwitch({ publicKey }: { publicKey: string }) {
  const [state, setState] = useState<State>("loading");

  useEffect(() => {
    if (!supported() || !publicKey) return void Promise.resolve().then(() => setState("unsupported"));
    worker().then((reg) => reg.pushManager.getSubscription())
      .then((sub) => setState(sub ? "on" : Notification.permission === "denied" ? "blocked" : "off"))
      .catch(() => setState("unsupported"));
  }, [publicKey]);

  async function turnOn() {
    if ((await Notification.requestPermission()) !== "granted") return setState("blocked");
    const reg = await worker();
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(publicKey) });
    const { keys } = sub.toJSON();
    const saved = await savePush({ endpoint: sub.endpoint, p256dh: keys?.p256dh ?? "", auth: keys?.auth ?? "" });
    if (!saved.ok) await sub.unsubscribe(); // don't leave a device subscribed that the server can't reach
    setState(saved.ok ? "on" : "off");
  }

  async function turnOff() {
    const sub = await (await worker()).pushManager.getSubscription();
    if (sub) await Promise.all([sub.unsubscribe(), removePush(sub.endpoint)]);
    setState("off");
  }

  function flip() {
    const was = state;
    setState("busy");
    (was === "on" ? turnOff() : turnOn()).catch((e) => { console.error(e); setState(was); });
  }

  const disabled = state === "loading" || state === "busy" || state === "blocked" || state === "unsupported";
  return (
    <div className="rounded-2xl bg-surface p-1 shadow-[inset_0_0_0_1px_var(--line)]">
      <label className={`flex items-center justify-between gap-3 rounded-xl px-4 py-3.5 text-sm font-medium ${disabled ? "" : "cursor-pointer"}`}>
        <span className="flex-1">Notify me when I pass {WARNING_LINE} this month</span>
        {STATUS[state] && <span className="text-xs font-normal text-muted">{STATUS[state]}</span>}
        <input type="checkbox" role="switch" checked={state === "on"} disabled={disabled} onChange={flip}
          className="relative h-6 w-10 shrink-0 cursor-pointer appearance-none rounded-full bg-muted/45 transition-colors before:absolute before:left-0.5 before:top-0.5 before:size-5 before:rounded-full before:bg-white before:shadow before:transition-transform checked:bg-[var(--back)] checked:before:translate-x-4 disabled:cursor-default disabled:opacity-50" />
      </label>
    </div>
  );
}
