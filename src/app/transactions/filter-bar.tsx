"use client";
import { useEffect, useOptimistic, useRef, useState } from "react";
import { categoryColor } from "@/lib/category-color";
import { FLOWS, recentMonths, UNCATEGORIZED, type Filters, type Flow } from "@/lib/filters";
import { TXN_TYPES } from "@/lib/txn-input";
import { Icon } from "../ui-icon";
import { useSwitch } from "../dashboard/switcher";

type Opt = { id: string; name: string };
type Group = Opt & { startDate: string; endDate: string | null }; // an event or chapter, newest first
// `month`: the month on screen, kept in the address even while a search looks through all months.
type Props = { filters: Filters; month: string; today: string; accounts: Opt[]; categories: Opt[]; subcategories: (Opt & { categoryId: string })[]; events: Group[]; chapters: Group[] };
type Key = "month" | "account" | "type" | "category" | "subcategory" | "event" | "chapter";

/** Linear-style filters (Dec 15): each one reads as a sentence chip, "Category is Food". Click the value to
 *  change it, ✕ to drop it, "Filter" (or press F) to add one. Everything lives in the address, as before. */
export function FilterBar({ filters, month, today, accounts, categories, subcategories, events, chapters }: Props) {
  const switchTo = useSwitch(); // the old list stays on screen, dimmed, until the new one is ready (as on Home)
  const [flow, setFlow] = useOptimistic(filters.flow); // the tab pill slides at once, before the new list arrives
  const menu = useRef<HTMLDivElement>(null);
  const [adding, setAdding] = useState<Key | null>(null); // second step of the menu: picking a value
  const [anchor, setAnchor] = useState("--filter"); // what the menu opens under: the Filter button or a chip

  const values: Record<Key, string | undefined> = {
    month, account: filters.accountId, type: filters.type,
    category: filters.categoryId, subcategory: filters.subcategoryId, event: filters.eventId, chapter: filters.chapterId,
  };
  const choices: Record<Key, Opt[]> = {
    month: recentMonths(today),
    account: accounts,
    type: TXN_TYPES.map((t) => ({ id: t, name: t[0].toUpperCase() + t.slice(1) })),
    category: [...categories, UNCATEGORIZED], // "none": rows with no category (Home's Uncategorized links here)
    subcategory: subcategories.filter((s) => s.categoryId === filters.categoryId),
    event: events,
    chapter: chapters,
  };
  const LABEL: Record<Key, string> = { month: "Month", account: "Account", type: "Type", category: "Category", subcategory: "Subcategory", event: "Event", chapter: "Chapter" };

  /** Change one filter and reload the list. A new category drops the old subcategory (it belonged to the old one).
   *  Typing a search replaces the history entry instead of adding one per keystroke. */
  const go = (key: Key | "q" | "flow" | "scope", value?: string) => {
    const p = new URLSearchParams(Object.entries({ ...values, q: filters.q, flow: filters.flow, scope: filters.inMonth ? "month" : undefined })
      .filter((e): e is [string, string] => !!e[1]));
    if (value) p.set(key, value); else p.delete(key);
    if (key === "category") p.delete("subcategory");
    switchTo(`/transactions${p.size ? `?${p}` : ""}`, key === "flow" ? () => setFlow(value as Flow | undefined) : undefined, key === "q");
  };
  /** Open the menu, under `at`, at step 1 or straight at one filter's choices. */
  const openMenu = (at: string, step: Key | null = null) => { setAnchor(at); setAdding(step); menu.current?.showPopover(); };

  // F opens the filter menu (Linear's shortcut), / jumps to search, unless you're typing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName)) return;
      if (e.key === "/") { e.preventDefault(); document.getElementById("txn-search")?.focus(); return; }
      if (e.key !== "f") return;
      e.preventDefault();
      openMenu("--filter");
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
  const tab = tabs.indexOf(flow ?? "");
  const groupKey = adding === "event" || adding === "chapter" ? adding : null; // hundreds of these: a search box, not a list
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
          {k === "event" || k === "chapter" ? (
            <button type="button" onClick={() => openMenu(`--chip-${k}`, k)} style={{ anchorName: `--chip-${k}` } as React.CSSProperties}
              className="ml-1 max-w-48 truncate rounded-full px-1.5 py-1 font-medium hover:bg-line/60">
              {nameOf(k, values[k]!)}
            </button>
          ) : (
          // The value is a real select laid over the text, so changing it uses the phone's own picker.
          <label className="relative ml-1 flex items-center gap-1.5 rounded-full px-1.5 py-1 font-medium hover:bg-line/60 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ink">
            {k === "category" && <span aria-hidden className="size-2 rounded-full" style={{ background: categoryColor(nameOf(k, values[k]!)) }} />}
            {nameOf(k, values[k]!)}
            <select aria-label={LABEL[k]} value={values[k]} onChange={(e) => go(k, e.target.value)}
              className="absolute inset-0 cursor-pointer opacity-0">
              {choices[k].map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
          </label>
          )}
          <button type="button" aria-label={`Remove ${LABEL[k]} filter`} onClick={() => go(k)}
            className="mr-0.5 flex size-8 items-center justify-center rounded-full text-muted hover:bg-line/60 hover:text-ink">
            <Icon size={12} d="M5 5l10 10M15 5L5 15" />
          </button>
        </span>
      ))}

      {open.length > 0 && (
        <button type="button" onClick={() => openMenu("--filter")}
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
        style={{ positionAnchor: anchor } as React.CSSProperties}
        className={`menu-popover rounded-xl border border-line bg-surface p-1 text-sm text-ink shadow-[0_12px_32px_rgb(0_0_0/0.14)] ${
          groupKey ? "as-sheet w-80" : "max-h-80 w-56 overflow-y-auto"}`}>
        {/* Step 2 says which filter you're picking, with a way back. */}
        {adding && (
          <button type="button" role="menuitem" onClick={() => { setAdding(null); focusFirst(); }}
            className="mb-1 flex w-full items-center gap-1.5 rounded-lg border-b border-line px-2 py-2 text-left text-xs font-semibold text-muted hover:bg-canvas hover:text-ink">
            <Icon size={12} d="M12.5 5l-5 5 5 5" />{LABEL[adding]}
          </button>
        )}
        {groupKey && (
          <GroupPicker key={groupKey} label={LABEL[groupKey]} groups={groupKey === "event" ? events : chapters} current={values[groupKey]}
            year={today.slice(0, 4)} onPick={(id) => { menu.current?.hidePopover(); go(groupKey, id); }} />
        )}
        {!groupKey && (adding ? choices[adding] : open.map((k) => ({ id: k, name: LABEL[k] }))).map((o) => (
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

      <SearchBox value={filters.q} inMonth={!!filters.inMonth} onSearch={(q) => go("q", q)}
        onScope={() => go("scope", filters.inMonth ? undefined : "month")} />
      {(active.length > 0 || filters.q || filters.flow) && (
        <button type="button" onClick={() => switchTo("/transactions", () => setFlow(undefined))} className="h-9 rounded-full px-3 text-sm text-muted hover:text-ink">
          Clear
        </button>
      )}
    </div>
  );
}

const SEARCH_WAIT_MS = 250;

/** Description search, as you type (a short pause first, so each keystroke isn't a page load; Enter runs it now).
 *  The scope button inside the box limits it to the month on screen or opens it to every month. */
function SearchBox({ value, inMonth, onSearch, onScope }: { value?: string; inMonth: boolean; onSearch: (q: string) => void; onScope: () => void }) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const run = (q: string) => { clearTimeout(timer.current); if (q !== (value ?? "")) onSearch(q); };
  return (
    <label className="ml-auto flex h-9 min-w-40 flex-1 items-center gap-2 rounded-full bg-surface pl-3 pr-1 text-sm shadow-[inset_0_0_0_1px_var(--line)] focus-within:shadow-[inset_0_0_0_1.5px_var(--ink)] sm:max-w-80">
      <Icon size={14} d="M9 15A6 6 0 1 0 9 3a6 6 0 0 0 0 12zM17 17l-3.5-3.5" />
      <input id="txn-search" type="search" placeholder="Search" defaultValue={value} aria-label="Search descriptions"
        className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted"
        aria-keyshortcuts="/"
        onChange={(e) => { const q = e.currentTarget.value.trim(); clearTimeout(timer.current); timer.current = setTimeout(() => run(q), SEARCH_WAIT_MS); }}
        onKeyDown={(e) => e.key === "Enter" && run(e.currentTarget.value.trim())} />
      <button type="button" aria-pressed={inMonth} onClick={onScope} title="Where to search"
        className="pressable tap h-7 shrink-0 rounded-full bg-line/60 px-2.5 text-xs font-medium text-muted transition-colors hover:bg-line hover:text-ink aria-pressed:bg-ink aria-pressed:text-canvas">
        {inMonth ? "This month" : "All months"}
      </button>
    </label>
  );
}

const md = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
/** "Mar 3 – Mar 5", "Sep 1 – now" (a chapter still going), with the year when it isn't this one. */
const dateRange = (g: Group, year: string) =>
  (g.endDate === g.startDate ? md(g.startDate) : `${md(g.startDate)} – ${g.endDate ? md(g.endDate) : "now"}`) +
  (g.startDate.startsWith(year) ? "" : `, ${g.startDate.slice(0, 4)}`);

/** Events and chapters can run to hundreds, so picking one is a combobox (Linear's filter search): type to narrow,
 *  ↑/↓ to move, Enter to pick, Escape closes (the popover's own). Newest first, about 8 rows tall, then it scrolls. */
function GroupPicker({ label, groups, current, year, onPick }: { label: string; groups: Group[]; current?: string; year: string; onPick: (id: string) => void }) {
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const list = useRef<HTMLUListElement>(null);
  const typed = q.trim().toLowerCase();
  const shown = typed ? groups.filter((g) => g.name.toLowerCase().includes(typed)) : groups;
  const at = Math.min(active, shown.length - 1);
  useEffect(() => { list.current?.children[at]?.scrollIntoView({ block: "nearest" }); }, [at]);
  const optId = (id: string) => `pick-${id}`;
  return (
    <>
      <label className="flex h-10 items-center gap-2 border-b border-line px-2.5 text-muted">
        <Icon size={14} d="M9 15A6 6 0 1 0 9 3a6 6 0 0 0 0 12zM17 17l-3.5-3.5" />
        <input data-choice value={q} placeholder={`Find ${label.toLowerCase()}`} aria-label={`Find ${label.toLowerCase()}`}
          role="combobox" aria-expanded aria-controls="pick-list" aria-activedescendant={shown[at] ? optId(shown[at].id) : undefined}
          onChange={(e) => { setQ(e.target.value); setActive(0); }}
          onKeyDown={(e) => {
            const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
            if (step) { e.preventDefault(); e.stopPropagation(); setActive((at + step + shown.length) % Math.max(1, shown.length)); }
            if (e.key === "Enter" && shown[at]) { e.preventDefault(); onPick(shown[at].id); }
          }}
          className="min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-muted pointer-coarse:text-base" />
      </label>
      <ul ref={list} id="pick-list" role="listbox" aria-label={label} className="max-h-80 overflow-y-auto overscroll-contain py-1 [scrollbar-width:thin]">
        {shown.map((g, i) => (
          <li key={g.id} id={optId(g.id)} role="option" aria-selected={i === at} onClick={() => onPick(g.id)} onPointerMove={() => setActive(i)}
            className={`flex h-10 cursor-pointer items-center gap-3 rounded-lg px-2.5 pointer-coarse:h-11 ${i === at ? "bg-canvas" : ""}`}>
            <span className={`min-w-0 flex-1 truncate ${g.id === current ? "font-semibold" : "font-medium"}`}>{g.name}</span>
            <span className="shrink-0 text-xs tabular-nums text-muted">{dateRange(g, year)}</span>
            {g.id === current && <Icon size={14} d="M4.5 10.5l3.5 3.5 7.5-8" />}
          </li>
        ))}
        {shown.length === 0 && <li className="px-2.5 py-3 text-muted">No matches</li>}
      </ul>
    </>
  );
}
