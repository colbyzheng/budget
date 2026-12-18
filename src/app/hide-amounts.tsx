"use client";
import { useState, useSyncExternalStore, useTransition } from "react";
import { Modal } from "./modal";
import { checkPin, hasPin, setPin } from "./settings/actions";
import { Icon } from "./ui-icon";

const KEY = "hideAmounts";
// The class on <html> is the single source of truth; the inline script in the layout sets it before paint.
const subscribe = (cb: () => void) => {
  const o = new MutationObserver(cb);
  o.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => o.disconnect();
};
const hidden = () => document.documentElement.classList.contains("hide-amounts");
const show = (on: boolean) => {
  document.documentElement.classList.toggle("hide-amounts", !on);
  localStorage.setItem(KEY, on ? "0" : "1");
};

/** Eye button. Hiding is one tap; showing again asks for your PIN (Colby, Dec 16), checked on the server. */
export function HideAmounts() {
  const on = useSyncExternalStore(subscribe, hidden, () => false);
  const [asking, setAsking] = useState<"check" | "set" | null>(null);
  const [, start] = useTransition();
  const click = () => {
    if (!on) return show(false);
    start(async () => setAsking((await hasPin()) ? "check" : "set"));
  };
  return (
    <>
      <button type="button" onClick={click} aria-pressed={on} aria-label={on ? "Show amounts" : "Hide amounts"}
        className="flex size-11 items-center justify-center rounded-full text-muted hover:bg-surface hover:text-ink">
        <Icon size={18} d={on
          ? "M3 3l14 14M8.6 8.7a2 2 0 0 0 2.7 2.7M5.5 5.6C3.9 6.7 2.7 8.2 2 10c1.5 3.8 4.6 6 8 6 1.5 0 2.9-.4 4.2-1.2M8.4 4.2A8 8 0 0 1 10 4c3.4 0 6.5 2.2 8 6-.4 1-1 2-1.7 2.8"
          : "M2 10c1.5-3.8 4.6-6 8-6s6.5 2.2 8 6c-1.5 3.8-4.6 6-8 6s-6.5-2.2-8-6zM10 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z"} />
      </button>
      {asking && (
        <Modal width="narrow" onClose={() => setAsking(null)}>
          <PinForm setting={asking === "set"} onDone={() => { show(true); setAsking(null); }} />
        </Modal>
      )}
    </>
  );
}

const pinInput = "h-12 w-full rounded-xl bg-surface px-3 text-center text-2xl tracking-[0.5em] shadow-[inset_0_0_0_1px_var(--line)] outline-none focus:shadow-[inset_0_0_0_1.5px_var(--ink)]";

/** Enter the PIN, or (first time) choose one and type it twice. */
function PinForm({ setting, onDone }: { setting: boolean; onDone: () => void }) {
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const pin = String(data.get("pin") ?? "");
    if (setting && pin !== data.get("again")) return setError("The two PINs don't match.");
    start(async () => {
      const r = setting ? await setPin(pin) : await checkPin(pin);
      if (r.ok) onDone();
      else setError(r.message ?? "Try again.");
    });
  }
  const digits = { type: "password", inputMode: "numeric", autoComplete: "off", maxLength: 8, pattern: "\\d*" } as const;
  return (
    <form onSubmit={submit} className="grid gap-3 text-center">
      <h2 className="text-lg font-semibold">{setting ? "Choose a PIN" : "Enter your PIN"}</h2>
      <p className="text-sm text-muted">{setting ? "4 to 8 digits. You'll need it to show amounts again." : "To show amounts."}</p>
      <input name="pin" aria-label="PIN" autoFocus {...digits} className={pinInput} onChange={() => setError("")} />
      {setting && <input name="again" aria-label="PIN again" placeholder="again" {...digits} className={`${pinInput} placeholder:text-base placeholder:tracking-normal`} />}
      <p role="status" className="h-5 text-sm text-[var(--danger)]">{error}</p>
      <button disabled={pending} className="h-11 rounded-xl bg-ink font-semibold text-canvas disabled:opacity-50">
        {pending ? "Checking…" : setting ? "Save PIN and show" : "Show amounts"}
      </button>
    </form>
  );
}

/** Runs before the page paints, so hidden amounts never flash on reload. */
export const hideAmountsScript = `try{localStorage.getItem("${KEY}")==="1"&&document.documentElement.classList.add("hide-amounts")}catch(e){}`;
