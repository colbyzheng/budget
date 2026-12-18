"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { categoryColor } from "@/lib/category-color";
import { FLOWS, recentMonths, type Filters, type Flow } from "@/lib/filters";
import { TXN_TYPES } from "@/lib/txn-input";
import { Icon } from "../ui-icon";

type Opt = { id: string; name: string };
type Props = { filters: Filters; today: string; accounts: Opt[]; categories: Opt[]; subcategories: (Opt & { categoryId: string })[]; events: Opt[]; chapters: Opt[] };
type Key = "month" | "account" | "type" | "category" | "subcategory" | "event" | "chapter";

/** Linear-style filters (Dec 15): each one reads as a sentence chip, "Category is Food". Click the value to
 *  change it, ✕ to drop it, "Filter" (or press F) to add one. Everything lives in the address, as before. */
export function FilterBar({ filters, today, accounts, categories, subcategories, events, chapters }: Props) {
  const router = useRouter();
  const menu = useRef<HTMLDivElement>(null);
  const [adding, setAdding] = useState<Key | null>(null); // second step of the menu: picking a value

  const values: Record<Key, string | undefined> = {
    month: filters.month, account: filters.accountId, type: filters.type,
    category: filters.categoryId, subcategory: filters.subcategoryId, event: filters.eventId, chapter: filters.chapterId,
  };
  const choices: Record<Key, Opt[]> = {
    month: recentMonths(today),
    account: accounts,
    type: TXN_TYPES.map((t) => ({ id: t, name: t[0].toUpperCase() + t.slice(1) })),
    category: categories,
    subcategory: subcategories.filter((s) => s.categoryId === filters.categoryId),
    event: events,
    chapter: chapters,
  };
  const LABEL: Record<Key, string> = { month: "Month", account: "Account", type: "Type", category: "Category", subcategory: "Subcategory", event: "Event", chapter: "Chapter" };

  /** Change one filter and reload the list. A new category drops the old subcategory (it belonged to the old one). */
  const go = (key: Key | "q" | "flow", value?: string) => {
    const p = new URLSearchParams(Object.entries({ ...values, q: filters.q, flow: filters.flow }).filter((e): e is [string, string] => !!e[1]));
    if (value) p.set(key, value); else p.delete(key);
    if (key === "category") p.delete("subcategory");
    if (key === "q" && value) p.delete("month"); // a search looks through every month
    router.push(`/transactions${p.size ? `?${p}` : ""}`);
  };

  // F opens the filter menu (Linear's shortcut), / jumps to search, unless you're typing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName)) return;
      if (e.key === "/") { e.preventDefault(); document.getElementById("txn-search")?.focus(); return; }
      if (e.key !== "f") return;
      e.preventDefault();
      setAdding(null);
      menu.current?.showPopover();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // After the list re-renders (a new step), put focus on its first real choice.
  const focusFirst = () => requestAnimationFrame(() => menu.current?.querySelector<HTMLButtonElement>("[data-choice]")?.focus());

  // Month has its own ‹ › pager and the tabs cover type, so neither is a chip here.
  const chipKeys = (Object.keys(values) as Key[]).filter((k) => k !== "month" && k !== "type");
  const active = chipKeys.filter((k) => values[k]);
  const open = chipKeys.filter((k) => !values[k] && choices[k].length > 0);
  const tabs: (Flow | "")[] = ["", ...(Object.keys(FLOWS) as Flow[])];
  const tab = tabs.indexOf(filters.flow ?? "");
  const nameOf = (k: Key, id: string) => choices[k].find((o) => o.id === id)?.name ?? "…";

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      {/* All · Out · In · Transfers: one pill slides to the chosen tab (same motion as the form's type tabs). */}
      <div role="tablist" aria-label="Show" className="relative grid grid-cols-4 rounded-full bg-line/70 p-1 text-sm font-medium"
        style={{ "--i": tab } as React.CSSProperties}>
        <span aria-hidden className="slide absolute inset-y-1 left-1 w-[calc(25%-2px)] translate-x-[calc(var(--i)*100%)] rounded-full bg-surface shadow-sm" />
        {tabs.map((f, i) => (
          <button key={f || "all"} type="button" role="tab" aria-selected={tab === i} onClick={() => go("flow", f)}
            className={`relative min-h-8 rounded-full px-3.5 transition-colors duration-300 pointer-coarse:min-h-10 ${tab === i ? "text-ink" : "text-muted hover:text-ink"}`}>
            {f ? FLOWS[f] : "All"}
          </button>
        ))}
      </div>
      {active.map((k) => (
        <span key={k} className="flex h-9 items-center rounded-full bg-surface text-sm shadow-[inset_0_0_0_1px_var(--line)]">
          <span className="pl-3.5 text-muted">{LABEL[k]} is</span>
          {/* The value is a real select laid over the text, so changing it uses the phone's own picker. */}
          <label className="relative ml-1 flex items-center gap-1.5 rounded-full px-1.5 py-1 font-medium hover:bg-line/60 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ink">
            {k === "category" && <span aria-hidden className="size-2 rounded-full" style={{ background: categoryColor(nameOf(k, values[k]!)) }} />}
            {nameOf(k, values[k]!)}
            <select aria-label={LABEL[k]} value={values[k]} onChange={(e) => go(k, e.target.value)}
              className="absolute inset-0 cursor-pointer opacity-0">
              {choices[k].map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
          </label>
          <button type="button" aria-label={`Remove ${LABEL[k]} filter`} onClick={() => go(k)}
            className="mr-0.5 flex size-8 items-center justify-center rounded-full text-muted hover:bg-line/60 hover:text-ink">
            <Icon size={12} d="M5 5l10 10M15 5L5 15" />
          </button>
        </span>
      ))}

      {open.length > 0 && (
        <button type="button" popoverTarget="filter-menu" onClick={() => setAdding(null)}
          className="filter-anchor flex h-9 items-center gap-1.5 rounded-full border border-dashed border-muted/40 px-3 text-sm text-muted hover:bg-surface hover:text-ink">
          <Icon size={14} d="M10 4v12M4 10h12" />
          Filter
          <kbd className="ml-1 rounded border border-line px-1 text-[10px] font-medium">F</kbd>
        </button>
      )}
      {/* Native popover: closes on Escape or a click outside for free. */}
      {/* Keyboard: focus lands on the first item when it opens (or moves to step 2); ↑/↓ move between items. */}
      <div ref={menu} id="filter-menu" popover="auto" role="menu" aria-label={adding ? `Pick a ${LABEL[adding].toLowerCase()}` : "Filter by"}
        onToggle={(e) => (e as unknown as ToggleEvent).newState === "open" && focusFirst()}
        onKeyDown={(e) => {
          if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
          e.preventDefault();
          const items = [...(menu.current?.querySelectorAll("button") ?? [])];
          const i = items.indexOf(document.activeElement as HTMLButtonElement);
          items[(i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus();
        }}
        className="menu-popover max-h-80 w-56 overflow-y-auto rounded-xl border border-line bg-surface p-1 text-sm text-ink shadow-[0_12px_32px_rgb(0_0_0/0.14)]">
        {/* Step 2 says which filter you're picking, with a way back. */}
        {adding && (
          <button type="button" role="menuitem" onClick={() => { setAdding(null); focusFirst(); }}
            className="mb-1 flex w-full items-center gap-1.5 rounded-lg border-b border-line px-2 py-2 text-left text-xs font-semibold text-muted hover:bg-canvas hover:text-ink">
            <Icon size={12} d="M12.5 5l-5 5 5 5" />{LABEL[adding]}
          </button>
        )}
        {(adding ? choices[adding] : open.map((k) => ({ id: k, name: LABEL[k] }))).map((o) => (
          <button key={o.id} type="button" role="menuitem" data-choice
            onClick={() => {
              if (!adding) { setAdding(o.id as Key); return focusFirst(); }
              menu.current?.hidePopover();
              go(adding, o.id);
            }}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left hover:bg-canvas">
            {adding === "category" && <span aria-hidden className="size-2 rounded-full" style={{ background: categoryColor(o.name) }} />}
            {o.name}
          </button>
        ))}
      </div>

      <SearchBox value={filters.q} onSearch={(q) => go("q", q)} />
      {(active.length > 0 || filters.q || filters.flow) && (
        <button type="button" onClick={() => router.push("/transactions")} className="h-9 rounded-full px-3 text-sm text-muted hover:text-ink">
          Clear
        </button>
      )}
    </div>
  );
}

/** Description search: runs when you press Enter or leave the box. */
function SearchBox({ value, onSearch }: { value?: string; onSearch: (q: string) => void }) {
  return (
    <label className="ml-auto flex h-9 min-w-40 flex-1 items-center gap-2 rounded-full bg-surface px-3 text-sm shadow-[inset_0_0_0_1px_var(--line)] focus-within:shadow-[inset_0_0_0_1.5px_var(--ink)] sm:max-w-64">
      <Icon size={14} d="M9 15A6 6 0 1 0 9 3a6 6 0 0 0 0 12zM17 17l-3.5-3.5" />
      <input id="txn-search" type="search" placeholder="Search all months" defaultValue={value} aria-label="Search all months"
        className="w-full bg-transparent outline-none placeholder:text-muted"
        aria-keyshortcuts="/"
        onKeyDown={(e) => e.key === "Enter" && onSearch(e.currentTarget.value.trim())}
        onBlur={(e) => e.currentTarget.value.trim() !== (value ?? "") && onSearch(e.currentTarget.value.trim())} />
    </label>
  );
}
