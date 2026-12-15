import Link from "next/link";
import { formatCents } from "@/lib/money";
import type { Spending } from "@/lib/spending";

type Props = { month: string; accounts: Spending[]; accountId?: string; allCents: number };

/** Monzo-style account switch: pick one account and the whole dashboard recounts for it alone.
 *  Each chip carries what was paid from that account, so this also replaces the old "Paid from" card.
 *  Only accounts used this month appear (11 chips would bury the 3 that matter). */
export function AccountChips({ month, accounts, accountId, allCents }: Props) {
  const chip = (id: string | undefined, name: string, cents: number) => {
    const on = id === accountId;
    const href = id && !on ? `/?month=${month}&account=${id}` : `/?month=${month}`; // tapping the lit chip goes back to All
    return (
      <Link key={id ?? "all"} href={href} aria-current={on ? "true" : undefined}
        className={`pressable flex shrink-0 items-baseline gap-2 rounded-full border px-3.5 py-2 text-sm ${
          on ? "border-ink bg-ink text-canvas" : "border-line bg-surface text-ink hover:border-muted/50"}`}>
        <span className="font-medium">{name}</span>
        <span className={`amount tabular-nums ${on ? "opacity-70" : "text-muted"}`}>{formatCents(cents).replace(/\.\d\d$/, "")}</span>
      </Link>
    );
  };
  return (
    <nav aria-label="Account" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
      {chip(undefined, "All accounts", allCents)}
      {accounts.filter((a) => a.spentCents !== 0 || a.id === accountId).map((a) => chip(a.id, a.name, a.spentCents))}
    </nav>
  );
}
