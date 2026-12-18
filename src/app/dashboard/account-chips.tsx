"use client";
import { useEffect, useOptimistic, useRef } from "react";
import { formatWhole } from "@/lib/money";
import type { Spending } from "@/lib/spending";
import { useTween } from "../use-tween";
import { SwitchLink } from "./switcher";

type Props = { month: string; accounts: Spending[]; accountId?: string; allCents: number };

/** Monzo-style account switch: pick one account and the whole dashboard recounts for it alone.
 *  Each chip carries what was paid from that account this month. So it can't be read as a balance, a thin bar
 *  under it shows its share of the month's spending.
 *  Only accounts used this month appear (11 chips would bury the 3 that matter), in a fixed order (most used first). */
export function AccountChips({ month, accounts, accountId, allCents }: Props) {
  const [lit, setLit] = useOptimistic(accountId); // the tapped chip lights up at once, before the new numbers arrive
  const row = useRef<HTMLElement>(null);
  // Phone: the row scrolls sideways, so bring the lit chip into view (sideways only, the page doesn't move).
  useEffect(() => {
    const r = row.current, c = r?.querySelector<HTMLElement>("[aria-current]");
    if (r && c && (c.offsetLeft < r.scrollLeft || c.offsetLeft + c.offsetWidth > r.scrollLeft + r.clientWidth))
      r.scrollTo({ left: c.offsetLeft - r.clientWidth / 2 + c.offsetWidth / 2, behavior: "smooth" });
  }, [lit]);
  const spent = Math.max(1, accounts.reduce((t, a) => t + Math.max(0, a.spentCents), 0));
  return (
    <nav ref={row} aria-label="Account" data-no-swipe
      className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
      <Chip href={`/?month=${month}`} name="All accounts" cents={allCents} share={null} on={!lit} onSwitch={() => setLit(undefined)} />
      {accounts.filter((a) => a.spentCents !== 0 || a.id === accountId).map((a) => (
        <Chip key={a.id} href={a.id === lit ? `/?month=${month}` : `/?month=${month}&account=${a.id}`} // tapping the lit chip goes back to All
          name={a.name} cents={a.spentCents} share={Math.max(0, a.spentCents) / spent} on={a.id === lit}
          onSwitch={() => setLit(a.id === lit ? undefined : a.id)} />
      ))}
    </nav>
  );
}

function Chip({ href, name, cents, share, on, onSwitch }: { href: string; name: string; cents: number; share: number | null; on: boolean; onSwitch: () => void }) {
  const shown = useTween(cents);
  return (
    <SwitchLink href={href} onSwitch={onSwitch} aria-current={on ? "true" : undefined}
      className={`pressable relative flex h-11 shrink-0 items-center gap-2 overflow-hidden rounded-full border px-3.5 text-sm transition-colors duration-200 sm:h-10 ${
        on ? "border-ink bg-ink text-canvas" : "border-line bg-surface text-ink hover:border-muted/50"}`}>
      {/* Its share of the month as a thin bar along the bottom, like a slice of the strip below; glides on a switch. */}
      {share != null && <span aria-hidden className={`slide absolute bottom-1 left-3.5 h-0.5 rounded-full ${on ? "bg-canvas/55" : "bg-ink/30"}`}
        style={{ width: `calc(${share} * (100% - 1.75rem))` }} />}
      <span className="relative font-medium">{name}</span>
      {/* Spending is plain; an account that got more back than it paid reads "+", in the money-in colour. */}
      <span className={`amount relative tabular-nums ${cents < 0 ? "text-back" : on ? "opacity-70" : "text-muted"}`}>
        {shown < 0 ? `+${formatWhole(-shown)}` : formatWhole(shown)}
      </span>
    </SwitchLink>
  );
}
