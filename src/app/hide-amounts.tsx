"use client";
import { useSyncExternalStore } from "react";
import { Icon } from "./ui-icon";

const KEY = "hideAmounts";
// The class on <html> is the single source of truth; the inline script in the layout sets it before paint.
const subscribe = (cb: () => void) => {
  const o = new MutationObserver(cb);
  o.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => o.disconnect();
};
const hidden = () => document.documentElement.classList.contains("hide-amounts");

/** Eye button: blurs every amount in the app, and remembers the choice on this device. */
export function HideAmounts() {
  const on = useSyncExternalStore(subscribe, hidden, () => false);
  const toggle = () => {
    const next = !hidden();
    document.documentElement.classList.toggle("hide-amounts", next);
    localStorage.setItem(KEY, next ? "1" : "0");
  };
  return (
    <button type="button" onClick={toggle} aria-pressed={on} aria-label={on ? "Show amounts" : "Hide amounts"}
      className="flex size-10 items-center justify-center rounded-full text-muted hover:bg-surface hover:text-ink">
      <Icon size={18} d={on
        ? "M3 3l14 14M8.6 8.7a2 2 0 0 0 2.7 2.7M5.5 5.6C3.9 6.7 2.7 8.2 2 10c1.5 3.8 4.6 6 8 6 1.5 0 2.9-.4 4.2-1.2M8.4 4.2A8 8 0 0 1 10 4c3.4 0 6.5 2.2 8 6-.4 1-1 2-1.7 2.8"
        : "M2 10c1.5-3.8 4.6-6 8-6s6.5 2.2 8 6c-1.5 3.8-4.6 6-8 6s-6.5-2.2-8-6zM10 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z"} />
    </button>
  );
}

/** Runs before the page paints, so hidden amounts never flash on reload. */
export const hideAmountsScript = `try{localStorage.getItem("${KEY}")==="1"&&document.documentElement.classList.add("hide-amounts")}catch(e){}`;
