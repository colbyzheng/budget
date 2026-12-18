"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { categoryColor } from "@/lib/category-color";
import { formatCents } from "@/lib/money";
import { Modal } from "./modal";
import { search } from "./search-actions";
import { Icon } from "./ui-icon";

type Opt = { id: string; name: string };
type Item = { key: string; label: string; hint: string; href: string; dot?: string };
const PAGES: [string, string][] = [["Home", "/"], ["Transactions", "/transactions"], ["Balances", "/balances"], ["Budgets", "/budgets"], ["Settle up", "/settle-up"],
  ["Subscriptions", "/subscriptions"], ["Year in review", "/year"], ["Events", "/events"], ["Chapters", "/chapters"],
  ["Import from bank", "/transactions/import"], ["Rules", "/transactions/rules"]];

/** ⌘K (or Ctrl+K) from anywhere (Linear / Raycast): type to jump to a page, account, category, event or
 *  transaction. ↑/↓ move, Enter opens, Escape closes. */
export function CommandPalette({ accounts, categories }: { accounts: Opt[]; categories: Opt[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(false); // stays mounted after `open` goes false, until the exit animation ends
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Item[]>([]);
  const [at, setAt] = useState(0);
  const [, start] = useTransition();
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); setShown(true); setOpen((o) => !o); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Server results (transactions, events), a moment after you stop typing.
  useEffect(() => {
    if (q.trim().length < 2) return;
    const t = setTimeout(() => start(async () => {
      const r = await search(q);
      setFound([
        ...r.groups.map((g) => ({ key: g.id, label: g.name, hint: g.kind === "event" ? "Event" : "Chapter", href: `/${g.kind === "event" ? "events" : "chapters"}/${g.id}` })),
        ...r.txns.map((t) => ({ key: t.id, label: t.description, hint: `${new Date(`${t.date}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })} · ${formatCents(t.amountCents)}`,
          // Straight to that row: its month, with the row open in the side panel (or sheet).
          href: `/transactions?month=${t.date.slice(0, 7)}&open=${t.id}` })),
      ]);
    }), 150);
    return () => clearTimeout(t);
  }, [q]);

  const term = q.trim().toLowerCase();
  const has = (s: string) => s.toLowerCase().includes(term);
  const local: Item[] = [
    ...PAGES.filter(([n]) => !term || has(n)).map(([n, href]) => ({ key: href, label: n, hint: "Page", href })),
    ...(term ? accounts.filter((a) => has(a.name)).map((a) => ({ key: a.id, label: a.name, hint: "Account", href: `/transactions?account=${a.id}` })) : []),
    ...(term ? categories.filter((c) => has(c.name)).map((c) => ({ key: c.id, label: c.name, hint: "Category", href: `/categories/${c.id}`, dot: categoryColor(c.name) })) : []),
  ];
  const items = [...local, ...(term.length >= 2 ? found : [])].slice(0, 30);
  const go = (it: Item | undefined) => { if (!it) return; setOpen(false); router.push(it.href); };
  const closed = () => { setOpen(false); setShown(false); setQ(""); setFound([]); };

  return (
    <>
      <button type="button" onClick={() => { setShown(true); setOpen(true); }} aria-label="Search (⌘K)" aria-keyshortcuts="Meta+K"
        className="fixed bottom-[max(1.5rem,env(safe-area-inset-bottom))] right-24 z-10 flex size-14 items-center justify-center rounded-full bg-surface text-ink shadow-[0_6px_16px_rgb(0_0_0/0.14)] sm:hidden">
        <Icon d="M9 15A6 6 0 1 0 9 3a6 6 0 0 0 0 12zM17 17l-3.5-3.5" size={20} />
      </button>
      {shown && (
        <Modal open={open} onClose={closed}>
          <div className="-mx-1 flex items-center gap-2 border-b border-line px-1 pb-3">
            <Icon d="M9 15A6 6 0 1 0 9 3a6 6 0 0 0 0 12zM17 17l-3.5-3.5" size={18} />
            <input autoFocus value={q} placeholder="Search or jump to…" aria-label="Search" role="combobox" aria-expanded aria-controls="palette-list"
              aria-activedescendant={items[at] ? `pal-${at}` : undefined}
              onChange={(e) => { setQ(e.target.value); setAt(0); }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                  e.preventDefault();
                  const n = (at + (e.key === "ArrowDown" ? 1 : -1) + items.length) % Math.max(1, items.length);
                  setAt(n);
                  list.current?.children[n]?.scrollIntoView({ block: "nearest" });
                }
                if (e.key === "Enter") go(items[at]);
              }}
              className="h-10 w-full bg-transparent text-lg outline-none placeholder:text-muted" />
          </div>
          <ul ref={list} id="palette-list" role="listbox" className="-mx-2 mt-2 max-h-[55vh] overflow-y-auto">
            {items.length === 0 && <li className="px-3 py-6 text-center text-sm text-muted">No matches</li>}
            {items.map((it, i) => (
              <li key={it.key} id={`pal-${i}`} role="option" aria-selected={i === at}>
                <button type="button" onClick={() => go(it)} onPointerMove={() => setAt(i)}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm ${i === at ? "bg-line/60" : ""}`}>
                  {it.dot && <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: it.dot }} />}
                  <span className="min-w-0 flex-1 truncate font-medium">{it.label}</span>
                  <span className="shrink-0 text-xs text-muted">{it.hint}</span>
                </button>
              </li>
            ))}
          </ul>
        </Modal>
      )}
    </>
  );
}
