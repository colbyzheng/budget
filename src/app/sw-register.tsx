"use client";
import { useEffect } from "react";

/** Installs the service worker on every visit (not only when alerts are turned on), so the
 *  offline screen works from the first launch. Same file and scope as the push setup in Settings. */
export function RegisterServiceWorker() {
  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return null;
}
