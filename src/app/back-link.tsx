"use client";
import Link from "next/link";
import { BACK } from "./nav";
import { keepPlace } from "./phone-shell";

/** "‹ Events" at the top of a page you drilled into. On a phone the page slides back out and the list returns to
 *  where you left it. */
export function BackLink({ href, className = "", children }: { href: string; className?: string; children: React.ReactNode }) {
  return (
    <Link href={href} transitionTypes={BACK} onClick={keepPlace}
      className={`pressable -ml-2 inline-flex max-sm:min-h-10 max-sm:items-center rounded-full px-2 py-1 text-sm text-muted hover:text-ink ${className}`}>‹ {children}</Link>
  );
}
