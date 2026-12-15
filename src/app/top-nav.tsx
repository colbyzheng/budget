"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { HideAmounts } from "./hide-amounts";
import { SignOutButton } from "./sign-out-button";

const PAGES = [{ href: "/", name: "Home" }, { href: "/transactions", name: "Transactions" }];

/** One bar on every signed-in page, so it never changes under you (Linear/Stripe style: quiet text tabs,
 *  the current page in ink with a 2px underline). */
export function TopNav() {
  const path = usePathname();
  if (path.startsWith("/sign-in")) return null;
  return (
    <header className="mx-auto flex w-full max-w-4xl items-center gap-6 px-4 pt-4 sm:px-6">
      <span className="text-lg font-bold tracking-tight">Budget</span>
      <nav className="flex gap-1 self-stretch">
        {PAGES.map((p) => {
          const here = p.href === "/" ? path === "/" : path.startsWith(p.href);
          return (
            <Link key={p.href} href={p.href} aria-current={here ? "page" : undefined}
              className={`pressable relative px-3 py-3 text-sm font-medium ${here ? "text-ink" : "text-muted hover:text-ink"}`}>
              {p.name}
              {here && <span aria-hidden className="absolute inset-x-3 bottom-1.5 h-0.5 rounded-full bg-ink" />}
            </Link>
          );
        })}
      </nav>
      <span className="ml-auto flex items-center gap-1 text-sm text-muted">
        <HideAmounts />
        <SignOutButton />
      </span>
    </header>
  );
}
