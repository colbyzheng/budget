"use client";
import { useState } from "react";
import type { AccountKind, Bucket } from "@/lib/balances";
import { BUCKETS } from "@/lib/balances";
import { formatCents } from "@/lib/money";
import { card, monthName, splitCents } from "../dashboard/ui";
import { Modal } from "../modal";
import { useTween } from "../use-tween";
import { AreaChart } from "./area-chart";
import { SetBalance } from "./set-balance";

export type AccountView = {
  id: string; name: string; kind: AccountKind; bucket: Bucket;
  cents: number; // your side: a card's is negative (what you owe)
  series: number[]; // month-end balances, same order as `months`
  asOf: string | null; // the latest balance you entered (from a statement or the bank's app)
  recent: { id: string; date: string; description: string; category: string | null; cents: number }[];
};

const KIND: Record<AccountKind, string> = {
  checking: "Checking", credit: "Credit card", wallet: "Wallet", cash: "Cash", prepaid: "Prepaid",
  savings: "Savings", investment: "Investing", legacy: "Unsorted",
};
const owes = (a: AccountView) => a.bucket === "credit";
/** A card reads as what you owe (positive); everything else as what's in it. */
const shownCents = (a: AccountView, c = a.cents) => (owes(a) ? -c : c);
/** A balance typed in the last 30 days reads as current; older ones get a quiet nudge to update instead. */
const fresh = (asOf: string | null, today: string) => !!asOf && Date.parse(today) - Date.parse(asOf) <= 30 * 864e5;
const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** One tile per account, grouped Cash / Credit cards / Savings & investing. Desktop: the chosen account's panel
 *  stays open beside the tiles and cross-fades when you pick another. Phone: a tile opens the panel as a sheet. */
export function Accounts({ accounts, months, today }: { accounts: AccountView[]; months: string[]; today: string }) {
  const [openId, setOpenId] = useState(accounts.find((a) => a.kind === "checking")?.id ?? accounts[0]?.id);
  const [sheet, setSheet] = useState(false);
  const open = accounts.find((a) => a.id === openId);
  const choose = (id: string) => {
    setOpenId(id);
    if (!matchMedia("(min-width: 1024px)").matches) setSheet(true);
  };
  const groups = (Object.keys(BUCKETS) as Bucket[]).map((b) => ({ b, list: accounts.filter((a) => a.bucket === b) })).filter((g) => g.list.length);

  return (
    <div className="mt-6 grid gap-8 sm:mt-8 lg:grid-cols-[minmax(0,1fr)_26rem]">
      <div className="space-y-6 sm:space-y-8">
        {groups.map(({ b, list }) => {
          const total = list.reduce((s, a) => s + shownCents(a), 0);
          return (
            <section key={b} aria-labelledby={`g-${b}`}>
              <div className="mb-3 flex items-baseline justify-between gap-3 px-1">
                <h2 id={`g-${b}`} className="text-lg font-semibold">{BUCKETS[b]}</h2>
                <span className="amount font-semibold tabular-nums">{formatCents(total)}{b === "credit" && <span className="font-normal text-muted"> owed</span>}</span>
              </div>
              {/* Phone: two compact tiles a row, so every account shows in about a screen. */}
              <ul className="grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-3">
                {list.map((a) => (
                  <li key={a.id}>
                    <Tile a={a} on={a.id === openId} onPick={() => choose(a.id)} today={today} />
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      {open && (
        <aside className="hidden lg:block">
          <div className={`${card} sticky top-24`}>
            <Detail key={open.id} a={open} months={months} today={today} />
          </div>
        </aside>
      )}
      {open && sheet && (
        <Modal onClose={() => setSheet(false)}>
          <Detail a={open} months={months} today={today} />
        </Modal>
      )}
    </div>
  );
}

/** The tile: name, kind, balance, and a faint line of the last months behind it. */
function Tile({ a, on, onPick, today }: { a: AccountView; on: boolean; onPick: () => void; today: string }) {
  const s = a.series.map((c) => shownCents(a, c));
  const lo = Math.min(...s), hi = Math.max(...s);
  const pts = s.map((c, i) => `${s.length < 2 ? 50 : (i / (s.length - 1)) * 100},${34 - ((c - lo) / (hi - lo || 1)) * 28}`).join(" ");
  const [dollars, cents] = splitCents(Math.abs(shownCents(a)));
  return (
    <button type="button" onClick={onPick} aria-pressed={on}
      className={`pressable relative block w-full overflow-hidden rounded-2xl border bg-surface p-3 text-left sm:p-4 transition-[border-color,box-shadow] duration-200 ${
        on ? "border-ink shadow-[0_0_0_1px_var(--ink)]" : "border-line hover:border-muted/50"}`}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="truncate font-medium max-sm:pr-14 max-sm:text-sm">{a.name}</span>
        <span className="shrink-0 text-xs text-muted max-sm:hidden">{KIND[a.kind]}</span>
      </div>
      <p className="amount mt-2 text-xl font-bold sm:mt-4 sm:text-2xl tracking-tight tabular-nums">
        {shownCents(a) < 0 ? "−" : ""}{dollars}<span className="text-[0.6em] font-semibold text-muted">{cents}</span>
      </p>
      <p className="text-xs text-muted">{owes(a) ? "owed" : fresh(a.asOf, today) ? `Updated ${day(a.asOf!)}` : " "}</p>
      {s.length > 1 && (
        <svg aria-hidden viewBox="0 0 100 36" preserveAspectRatio="none" className="pointer-events-none absolute right-3 top-3 h-5 w-12 opacity-60 sm:bottom-3 sm:right-4 sm:top-auto sm:h-9 sm:w-24">
          <polyline points={pts} fill="none" stroke="var(--muted)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        </svg>
      )}
    </button>
  );
}

/** The open account: its balance (glides when you switch), its line, update-balance, and its latest activity. */
function Detail({ a, months, today }: { a: AccountView; months: string[]; today: string }) {
  const [at, setAt] = useState<number | null>(null);
  const [updating, setUpdating] = useState(false);
  const current = fresh(a.asOf, today);
  const series = a.series.map((c) => shownCents(a, c));
  const shown = useTween(at == null ? shownCents(a) : series[at], at == null ? 400 : 120);
  const [dollars, cents] = splitCents(Math.abs(shown));
  return (
    <div className="swap-in">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="truncate text-lg font-semibold">{a.name}</h2>
        <span className="shrink-0 text-sm text-muted">{KIND[a.kind]}</span>
      </div>
      <p className="mt-3 text-sm text-muted">{at != null ? `End of ${monthName(months[at])}` : owes(a) ? "Owed" : "Balance"}</p>
      <p className="amount text-5xl font-bold leading-none tracking-[-0.03em] tabular-nums">
        {shown < 0 ? "−" : ""}{dollars}<span className="text-[0.45em] font-semibold text-muted">{cents}</span>
      </p>
      {current && <p className="mt-2 text-sm text-muted">Updated {day(a.asOf!)}</p>}

      {/* Under the balance, where the "Updated" date sits (and clear of the + button). The form stays folded so a tap
          can't edit by accident. Not updated in 30 days: the button carries a dot. */}
      {updating ? (
        <div className="swap-in mt-4 rounded-xl bg-line/30 p-3">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[13px] font-medium text-muted">From your bank</p>
            <button type="button" onClick={() => setUpdating(false)} className="tap rounded-full px-2 py-0.5 text-[13px] text-muted hover:text-ink">Cancel</button>
          </div>
          <SetBalance account={a} credit={owes(a)} today={today} />
        </div>
      ) : (
        <button type="button" onClick={() => setUpdating(true)}
          className="pressable mt-3 inline-flex h-9 items-center gap-2 rounded-full bg-line/40 px-4 text-sm font-medium text-muted hover:bg-line/70 hover:text-ink">
          {!current && <span aria-hidden className="size-1.5 rounded-full bg-ink" />}Update
        </button>
      )}

      {series.length > 1 && <AreaChart series={series} labels={months.map((m) => monthName(m, true))} onScrub={setAt} className="mt-6 h-32" />}

      {a.recent.length > 0 && (
        <>
          <h3 className="mb-1 mt-6 text-[13px] font-medium text-muted">Recent</h3>
          <ul className="max-h-80 divide-y divide-line overflow-y-auto overscroll-contain [scrollbar-width:thin]">
            {a.recent.map((r) => (
              <li key={r.id} className="flex items-baseline gap-3 py-2 text-sm">
                <span className="w-12 shrink-0 tabular-nums text-muted">{day(r.date)}</span>
                <span className="min-w-0 flex-1 truncate">{r.description}</span>
                <span className={`amount shrink-0 tabular-nums ${r.cents > 0 ? "text-back" : ""}`}>{r.cents > 0 ? "+" : ""}{formatCents(Math.abs(r.cents))}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
