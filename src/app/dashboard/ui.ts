// Shared look for the dashboard.
import { formatCents } from "@/lib/money";
import type { Spending } from "@/lib/spending";

/** Cookie holding the day the $500 banner was closed (read on the server, so it stays closed all day). */
export const BANNER_COOKIE = "spend-banner-dismissed";

/** The category rows Home lists: spent something, or got something back. */
export const listed = (categories: Spending[]) => categories.filter((c) => c.spentCents > 0 || c.reimbursedCents > 0);

export const card = "rounded-2xl border border-line bg-surface p-5 sm:p-6";
export const cardTitle = "text-base font-semibold";

/** "$1,234.56" → ["$1,234", ".56"], so the cents can be set smaller. */
export const splitCents = (cents: number) => {
  const s = formatCents(cents);
  return [s.slice(0, -3), s.slice(-3)] as const;
};

/** "2026-11" → "November" (or "Nov" when short). */
export const monthName = (month: string, short = false) =>
  new Date(`${month}-15T12:00:00Z`).toLocaleString("en-US", { month: short ? "short" : "long", timeZone: "UTC" });

/** 1 → "1st", 22 → "22nd". */
export const ordinal = (n: number) => n + (["th", "st", "nd", "rd"][(n % 100 >> 3) ^ 1 && n % 10] || "th");
