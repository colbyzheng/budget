"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { HideAmounts } from "./hide-amounts";
import { SignOutButton } from "./sign-out-button";
import { Icon } from "./ui-icon";

// The four you use every day stay in the bar; the rest sit under More (Dec 18), so a phone fits them all.
const MAIN = [{ href: "/", name: "Home" }, { href: "/transactions", name: "Transactions" }, { href: "/balances", name: "Balances" }, { href: "/events", name: "Events" }];
const MORE = [{ href: "/budgets", name: "Budgets" }, { href: "/chapters", name: "Chapters" }, { href: "/settle-up", name: "Settle up" },
  { href: "/subscriptions", name: "Subscriptions" }, { href: "/year", name: "Year in review" }, { href: "/transactions/import", name: "Import" }, { href: "/transactions/rules", name: "Rules" }, { href: "/settings", name: "Settings" }];
const isHere = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`));
// Phones get tight padding (and 13px text on the smallest) so all five tabs fit a 320px screen.
const tab = (here: boolean) => `pressable relative flex min-h-11 min-w-11 items-center justify-center px-1 text-sm font-medium max-[359px]:text-[13px] sm:px-3 ${here ? "text-ink" : "text-muted hover:text-ink"}`;
const underline = <span aria-hidden className="absolute inset-x-1 bottom-1.5 h-0.5 rounded-full bg-ink sm:inset-x-3" />;
const item = "flex w-full items-center rounded-lg px-3 py-2.5 hover:bg-canvas";

/** One bar on every signed-in page, so it never changes under you (Linear/Stripe style: quiet text tabs,
 *  the current page in ink with a 2px underline). On phones the tabs drop to their own full-width row
 *  under the wordmark and icons (like GitHub's mobile site), and Sign out moves into More. */
export function TopNav() {
  const path = usePathname();
  const menu = useRef<HTMLDivElement>(null);
  if (path.startsWith("/sign-in")) return null;
  const inMore = MORE.find((m) => isHere(path, m.href));
  return (
    <header className="mx-auto flex w-full max-w-[90rem] flex-wrap items-center gap-x-3 whitespace-nowrap px-4 pt-[calc(1rem+env(safe-area-inset-top))] sm:flex-nowrap sm:gap-6 sm:px-6 lg:px-10">
      <span className="text-lg font-bold tracking-tight">Budget</span>
      {/* Phone: -mx-1 lines the tab text up with the wordmark and the icons above. */}
      <nav className="flex min-w-0 items-stretch self-stretch max-sm:order-last max-sm:-mx-1 max-sm:w-[calc(100%+0.5rem)] max-sm:justify-between sm:gap-1">
        {MAIN.map((p) => {
          // Import and Rules live under /transactions but belong to More, so Transactions isn't underlined there.
          const here = isHere(path, p.href) && !MORE.some((m) => isHere(path, m.href));
          return (
            <Link key={p.href} href={p.href} aria-current={here ? "page" : undefined} className={tab(here)}>
              {p.name}{here && underline}
            </Link>
          );
        })}
        {/* On a More page, the button shows that page's name (so you can still see where you are); phones have
            no room, so it stays "More" and the underline marks it. */}
        <button type="button" popoverTarget="more-menu" className={`more-anchor flex items-center gap-1 ${tab(!!inMore)}`}>
          <span className="sm:hidden">More</span>
          <span className="max-sm:hidden">{inMore?.name ?? "More"}</span>
          <Icon size={12} d="M5 8l5 5 5-5" />
          {inMore && underline}
        </button>
        <div ref={menu} id="more-menu" popover="auto" role="menu" aria-label="More pages"
          className="menu-popover for-more w-52 rounded-xl border border-line bg-surface p-1 text-sm text-ink shadow-[0_12px_32px_rgb(0_0_0/0.14)]">
          {MORE.map((p) => (
            <Link key={p.href} href={p.href} role="menuitem" onClick={() => menu.current?.hidePopover()} aria-current={inMore?.href === p.href ? "page" : undefined}
              className={`${item} ${inMore?.href === p.href ? "font-semibold" : ""}`}>
              {p.name}
            </Link>
          ))}
          <SignOutButton className={`${item} pressable text-muted sm:hidden`} />
        </div>
      </nav>
      <span className="ml-auto flex items-center gap-1 text-sm text-muted">
        <button type="button" onClick={() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", metaKey: true }))}
          className="mr-1 flex items-center gap-2 rounded-full px-3 py-1.5 shadow-[inset_0_0_0_1px_var(--line)] hover:text-ink max-sm:hidden">
          Search<kbd className="text-[11px] font-medium">⌘K</kbd>
        </button>
        <HideAmounts />
        <SignOutButton className="pressable rounded-full px-3 py-2 hover:bg-surface hover:text-ink max-sm:hidden" />
      </span>
    </header>
  );
}
