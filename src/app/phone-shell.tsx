"use client";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useLayoutEffect, useSyncExternalStore, ViewTransition } from "react";

const PHONE = "(width < 40rem)"; // the same breakpoint as the tab bar and the shell rules in globals.css
const watch = (cb: () => void) => { const q = matchMedia(PHONE); q.addEventListener("change", cb); return () => q.removeEventListener("change", cb); };
/** True on a phone-width screen (false on the server and on desktop). */
export const usePhone = () => useSyncExternalStore(watch, () => matchMedia(PHONE).matches, () => false);

// How a navigation is tagged (Link's transitionTypes) → the CSS class its page change animates with (globals.css).
const MOVES = { "nav-forward": "nav-forward", "nav-back": "nav-back", tab: "tab-fade", default: "none" };
const page = () => document.querySelector<HTMLElement>("body > main");

// Where each page was left, so a tab comes back the way you left it (iOS keeps a tab's place).
const left = new Map<string, number>();
let comeBack = 0; // when it was asked for: a request that no page change followed goes stale
/** The next page change returns to where that page was left (tab taps and Back), instead of starting at the top. */
export const keepPlace = () => { comeBack = Date.now(); };
export const toTop = () => page()?.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });

/** Keeps each page's place. Reads the path, so it sits behind its own Suspense (Cache Components rule). */
function Place() {
  const path = usePathname();

  useEffect(() => {
    const note = (e: Event) => { if (e.target === page()) left.set(location.pathname, (e.target as HTMLElement).scrollTop); };
    document.addEventListener("scroll", note, { capture: true, passive: true });
    window.addEventListener("popstate", keepPlace);
    return () => { document.removeEventListener("scroll", note, { capture: true }); window.removeEventListener("popstate", keepPlace); };
  }, []);

  useLayoutEffect(() => {
    const top = Date.now() - comeBack < 4000 ? left.get(path) ?? 0 : 0;
    comeBack = 0;
    left.set(path, top);
    const put = () => { const m = page(); if (m) m.scrollTop = top; };
    put(); // even for 0: a page kept alive in the DOM keeps its old scroll
    if (!top) return;
    // The page may arrive in two steps (skeleton, then content), so keep putting it back until it's tall enough,
    // a second and a half has passed, or a finger lands.
    const seen = new MutationObserver(put);
    seen.observe(document.body, { childList: true, subtree: true });
    const stop = () => seen.disconnect();
    const timer = setTimeout(stop, 1500);
    window.addEventListener("touchstart", stop, { once: true, passive: true });
    return () => { stop(); clearTimeout(timer); window.removeEventListener("touchstart", stop); };
  }, [path]);
  return null;
}

/** The phone app shell's behaviour (its layout is CSS: fixed bars, only <main> scrolls). Pages change with a
 *  cross-fade between tabs and a slide when drilling in or back; desktop passes "none", so nothing animates there.
 *  Untagged changes (the browser's Back, iOS's own edge swipe, month switches) never animate: iOS already draws
 *  the swipe, and a second animation on top would fight it. */
export function PhoneShell({ children }: { children: React.ReactNode }) {
  const moves = usePhone() ? MOVES : "none";
  return (
    <>
      <Suspense><Place /></Suspense>
      <ViewTransition update={moves} enter={moves} exit={moves} default="none">{children}</ViewTransition>
    </>
  );
}
