"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Modal } from "./modal";
import { BACK, MAIN, MORE, TAB, isHere, mainTab } from "./nav";
import { keepPlace, toTop } from "./phone-shell";
import { SignOutButton } from "./sign-out-button";
import { Icon } from "./ui-icon";

const TABS = [...MAIN, { href: "more", name: "More", icon: "M4.5 10h.01M10 10h.01M15.5 10h.01" }];
const tab = (here: boolean) => `pressable relative z-10 flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium tracking-wide ${here ? "text-ink" : "text-muted"}`;
const row = "pressable flex min-h-12 w-full items-center rounded-xl px-4 text-base";

/** Phones only (under 640px): the main pages as an iOS tab bar along the bottom, in thumb reach (Apple Wallet,
 *  Copilot Money). More opens a bottom sheet with the other pages and Sign out. The + stays a floating button
 *  above the bar, not a sixth slot: a tab bar is for places, not actions (Apple's HIG), and five tabs already
 *  fill a 375px screen at a comfortable width. */
export function TabBar() {
  const path = usePathname();
  const [more, setMore] = useState(false);
  // The pill moves the moment you tap, not when the next page has loaded; it settles on the real path after.
  const [tapped, setTapped] = useState<{ href: string; from: string } | null>(null);
  if (path.startsWith("/sign-in")) return null;
  const current = more ? "more" : tapped?.from === path ? tapped.href : mainTab(path);
  const at = TABS.findIndex((t) => t.href === current);
  const inMore = MORE.find((m) => isHere(path, m.href));

  return (
    <nav aria-label="Main" className="tab-bar fixed inset-x-0 bottom-0 z-20 sm:hidden">
      <div className="relative grid h-[49px] grid-cols-5">
        <span aria-hidden className="tab-pill pointer-events-none absolute inset-y-1 left-0 w-1/5 px-1.5" style={{ "--tab": Math.max(at, 0), opacity: at < 0 ? 0 : 1 } as React.CSSProperties}>
          <span className="block size-full rounded-2xl bg-ink/[0.07] dark:bg-ink/10" />
        </span>
        {TABS.map((t) => {
          const here = t.href === current;
          const body = <><Icon d={t.icon} size={22} stroke={t.href === "more" ? 3 : here ? 2.2 : 1.8} /><span>{t.name}</span></>;
          return t.href === "more" ? (
            <button key="more" type="button" aria-haspopup="dialog" aria-expanded={more} aria-current={here ? "page" : undefined} onClick={() => setMore(true)} className={tab(here)}>{body}</button>
          ) : (
            <Link key={t.href} href={t.href} aria-current={mainTab(path) === t.href ? "page" : undefined} className={tab(here)}
              // From a page inside this tab (an event), its tab is the way back; any other tab is a cross-fade.
              transitionTypes={path !== t.href && mainTab(path) === t.href ? BACK : TAB}
              onClick={(e) => {
                // Tapping the tab you're on scrolls it to the top, like every iOS tab bar.
                if (path === t.href) { if (!location.search) e.preventDefault(); return toTop(); }
                keepPlace();
                setTapped({ href: t.href, from: path });
              }}>{body}</Link>
          );
        })}
      </div>
      <Modal open={more} width="narrow" onClose={() => setMore(false)}>
        <h2 className="mb-3 px-1 text-lg font-semibold">More</h2>
        <div className="flex flex-col gap-0.5">
          {MORE.map((p) => (
            <Link key={p.href} href={p.href} transitionTypes={TAB} onClick={() => setMore(false)} aria-current={inMore?.href === p.href ? "page" : undefined}
              className={`${row} justify-between ${inMore?.href === p.href ? "bg-ink/[0.07] font-semibold" : "hover:bg-ink/5"}`}>
              {p.name}<span className="text-muted"><Icon d="M8 5l5 5-5 5" size={16} /></span>
            </Link>
          ))}
        </div>
        <SignOutButton className={`${row} mt-3 justify-center bg-ink/5 font-medium text-muted`} />
      </Modal>
    </nav>
  );
}
