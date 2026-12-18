"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { HideAmounts } from "./hide-amounts";
import { SignOutButton } from "./sign-out-button";

const PAGES = [{ href: "/", name: "Home" }, { href: "/transactions", name: "Transactions" }, { href: "/events", name: "Events" }, { href: "/chapters", name: "Chapters" }, { href: "/balances", name: "Balances" },
  { href: "/settle-up", name: "Settle up" }, { href: "/subscriptions", name: "Subscriptions" }, { href: "/year", name: "Year" }];

/** One bar on every signed-in page, so it never changes under you (Linear/Stripe style: quiet text tabs,
 *  the current page in ink with a 2px underline). */
export function TopNav() {
  const path = usePathname();
  if (path.startsWith("/sign-in")) return null;
  return (
    <header className="mx-auto flex w-full max-w-[90rem] items-center gap-3 whitespace-nowrap px-4 pt-4 sm:gap-6 sm:px-6 lg:px-10">
      <span className="text-lg font-bold tracking-tight">Budget</span>
      {/* The tabs don't all fit a phone: they scroll sideways, and the right edge fades so you can tell there's more. */}
      <nav className="flex min-w-0 self-stretch overflow-x-auto [scrollbar-width:none] max-sm:[mask-image:linear-gradient(to_right,#000_85%,transparent)] sm:gap-1">
        {PAGES.map((p) => {
          const here = p.href === "/" ? path === "/" : path.startsWith(p.href);
          return (
            <Link key={p.href} href={p.href} aria-current={here ? "page" : undefined}
              className={`pressable relative px-2 py-3 text-sm font-medium sm:px-3 ${here ? "text-ink" : "text-muted hover:text-ink"}`}>
              {p.name}
              {here && <span aria-hidden className="absolute inset-x-2 bottom-1.5 sm:inset-x-3 h-0.5 rounded-full bg-ink" />}
            </Link>
          );
        })}
      </nav>
      <span className="ml-auto flex items-center gap-1 text-sm text-muted">
        <button type="button" onClick={() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", metaKey: true }))}
          className="mr-1 flex items-center gap-2 rounded-full px-3 py-1.5 shadow-[inset_0_0_0_1px_var(--line)] hover:text-ink max-sm:hidden">
          Search<kbd className="text-[11px] font-medium">⌘K</kbd>
        </button>
        <HideAmounts />
        <SignOutButton />
      </span>
    </header>
  );
}
