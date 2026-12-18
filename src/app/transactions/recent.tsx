"use client";
import { useRef, useState, type KeyboardEvent } from "react";
import { formatCents } from "@/lib/money";
import type { TxnType } from "@/lib/txn-input";
import { Icon } from "../ui-icon";

/** A past transaction the Add panel offers to repeat. */
export type Recent = { id: string; type: TxnType; date: string; amountCents: number; description: string; accountId: string;
  toAccountId: string | null; categoryId: string | null; subcategoryId: string | null };
/** What a row shows besides the transaction itself (names live in the form's lookups). */
export type RowMeta = (r: Recent) => { account?: string; color: string };

const rowCls = "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm pointer-coarse:py-3";

/** One recent transaction: category dot, description, account, amount. Shared by the Recent menu and the
 *  description suggestions, so both read the same. */
function RecentRow({ r, meta }: { r: Recent; meta: RowMeta }) {
  const { account, color } = meta(r);
  const out = r.type === "expense" || r.type === "transfer"; // "+" only means money in
  return (
    <>
      <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: color }} />
      <span className="min-w-0 flex-1 truncate font-medium">{r.description || "No description"}</span>
      <span className="max-w-[9rem] shrink truncate text-muted">{account}</span>
      <span className={`amount shrink-0 text-right tabular-nums ${out ? "" : "text-back"}`}>{out ? "" : "+"}{formatCents(r.amountCents)}</span>
    </>
  );
}

/** The quiet clock button in the Add panel header and the list it opens (Colby, Dec 18: out of the way until asked).
 *  Native popover: Escape and an outside click close it. Arrow keys walk the rows. */
export function RecentMenu({ id, recent, meta, onPick }: { id: string; recent: Recent[]; meta: RowMeta; onPick: (r: Recent) => void }) {
  const menu = useRef<HTMLDivElement>(null);
  if (recent.length === 0) return null;
  const rows = () => [...(menu.current?.querySelectorAll<HTMLButtonElement>("button") ?? [])];
  const onKey = (e: KeyboardEvent) => {
    const all = rows(), i = all.indexOf(document.activeElement as HTMLButtonElement);
    const next = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: all.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    all[Math.max(0, Math.min(all.length - 1, next))]?.focus();
  };
  return (
    <>
      <button type="button" popoverTarget={id}
        className="recent-anchor pressable flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-muted hover:bg-line/60 hover:text-ink pointer-coarse:h-11">
        <Icon size={16} d="M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM10 6.5V10l2.5 1.5" />
        Recent
      </button>
      {/* Opening puts focus on the first row, so ↓ / Enter work straight away. */}
      <div ref={menu} id={id} popover="auto" role="menu" aria-label="Recent transactions" onKeyDown={onKey}
        onToggle={(e) => { if ((e.nativeEvent as ToggleEvent).newState === "open") rows()[0]?.focus(); }}
        className="menu-popover for-recent max-h-96 w-[26rem] overflow-y-auto overscroll-contain rounded-xl border border-line bg-surface p-1 text-ink shadow-[0_12px_32px_rgb(0_0_0/0.14)] [scrollbar-width:thin]">
        {recent.map((r) => (
          <button key={r.id} type="button" role="menuitem" onClick={() => { menu.current?.hidePopover(); onPick(r); }}
            className={`${rowCls} hover:bg-canvas focus-visible:bg-canvas focus-visible:outline-none`}>
            <RecentRow r={r} meta={meta} />
          </button>
        ))}
      </div>
    </>
  );
}

/** The description field with up to 5 matching recent transactions under it (a combobox, not a datalist,
 *  so each choice can show account and amount and fill the whole form). */
export function DescriptionCombo({ id, recent, meta, onPick, input }: {
  id: string; recent: Recent[]; meta: RowMeta; onPick: (r: Recent) => void; input: React.ComponentProps<"input"> & { value: string };
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const typed = input.value.trim().toLowerCase();
  // One per description (the newest), and not the exact text already in the box.
  const seen = new Set<string>();
  const matches = typed.length < 2 ? [] : recent.filter((r) => {
    const d = r.description.toLowerCase();
    if (!d.includes(typed) || d === typed || seen.has(d)) return false;
    seen.add(d);
    return true;
  }).slice(0, 5);
  const shown = open && matches.length > 0;
  const pick = (r: Recent) => { setOpen(false); setActive(-1); onPick(r); };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!shown) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (i + (e.key === "ArrowDown" ? 1 : matches.length - 1 + (i < 0 ? 1 : 0))) % matches.length);
    } else if (e.key === "Enter" && active >= 0) {
      e.preventDefault(); // pick, don't submit
      pick(matches[active]);
    } else if (e.key === "Escape") {
      e.preventDefault(); // close the suggestions, not the whole panel
      setOpen(false);
    }
  };
  return (
    <div className="relative w-full max-w-sm">
      <input {...input} role="combobox" aria-autocomplete="list" aria-expanded={shown} aria-controls={id}
        aria-activedescendant={shown && active >= 0 ? `${id}-${active}` : undefined} autoComplete="off"
        onChange={(e) => { input.onChange?.(e); setOpen(true); setActive(-1); }}
        onKeyDown={onKey} onBlur={() => setOpen(false)} />
      <ul id={id} role="listbox" aria-label="Recent matches" hidden={!shown}
        className="absolute inset-x-0 top-full z-10 mt-1 rounded-xl border border-line bg-surface p-1 text-ink shadow-[0_12px_32px_rgb(0_0_0/0.14)]">
        {matches.map((r, i) => (
          // mousedown, not click: the input would blur (and close the list) first.
          <li key={r.id} id={`${id}-${i}`} role="option" aria-selected={i === active}
            onMouseDown={(e) => { e.preventDefault(); pick(r); }} onMouseEnter={() => setActive(i)}
            className={`${rowCls} cursor-pointer ${i === active ? "bg-canvas" : ""}`}>
            <RecentRow r={r} meta={meta} />
          </li>
        ))}
      </ul>
    </div>
  );
}
