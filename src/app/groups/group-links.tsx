"use client";
import { Fragment, useRef, useState, useTransition } from "react";
import type { GroupKind } from "@/db/groups";
import { signedAmount } from "@/lib/money";
import type { TxnType } from "@/lib/txn-input";
import { Icon } from "../ui-icon";
import { deleteGroup, findToAdd, linkToGroup } from "./actions";
import { GROUP } from "./ui";

type Row = { id: string; date: string; description: string; type: TxnType; amountCents: number; account: string };
const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const CAP = 8; // suggestions shown before "Show all": a long chapter has hundreds

/** What's in it first (where any row can be taken out), then the search with your newest transactions (a flight
 *  booked weeks early), then what's in its dates: nothing ticked, so linking is always a choice. */
export function GroupLinks({ kind, groupId, startDate, linked, suggested, recent }: { kind: GroupKind; groupId: string; startDate: string; linked: Row[]; suggested: Row[]; recent: Row[] }) {
  const g = GROUP[kind];
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [all, setAll] = useState(false);
  const [found, setFound] = useState<Row[] | null>(null);
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const run = (ids: string[], to: string | null) => start(async () => {
    const r = await linkToGroup(kind, ids, to);
    setMessage(r?.ok ? "" : r?.message ?? "");
    // Only the rows just moved leave the selection; the rest stay ticked.
    setPicked((p) => new Set([...p].filter((id) => !ids.includes(id))));
    setFound((f) => f && f.filter((x) => !ids.includes(x.id))); // no search open: the refreshed props already have it
  });
  const search = (q: string) => {
    clearTimeout(timer.current); // wait for a pause in typing
    timer.current = setTimeout(() => start(async () => setFound(q.trim() ? await findToAdd(kind, q) : null)), 250);
  };
  const toggle = (id: string) => setPicked((p) => { const n = new Set(p); if (!n.delete(id)) n.add(id); return n; });
  const shown = all ? suggested : suggested.slice(0, CAP);
  const allPicked = shown.length > 0 && shown.every((r) => picked.has(r.id));
  const list = found ?? recent;

  const row = (r: Row, action: React.ReactNode) => (
    <li key={r.id} className="flex min-w-0 items-center gap-3 px-4 py-3 text-sm">
      {action}
      <span className="w-12 shrink-0 tabular-nums text-muted">{day(r.date)}</span>
      <span className="min-w-0 flex-1 truncate font-medium">{r.description || r.type}</span>
      <span className="hidden max-w-40 truncate text-muted sm:inline">{r.account}</span>
      <span className={`amount shrink-0 text-right font-medium tabular-nums sm:w-24 ${r.type === "expense" ? "" : "text-back"}`}>{signedAmount(r.type, r.amountCents)}</span>
    </li>
  );
  const iconBtn = "tap flex size-7 shrink-0 items-center justify-center rounded-full";
  const pill = "pressable h-9 rounded-full px-4 text-sm font-medium";

  return (
    // Desktop: what's in it on the left, ways to add on the right. Phone: one column, same order.
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-2 lg:gap-x-6">
      <section className="lg:sticky lg:top-24">
        <h2 className="mb-2 font-semibold">In this {g.one.toLowerCase()} <span className="font-normal text-muted tabular-nums">{linked.length || ""}</span></h2>
        {linked.length === 0 ? <p className="rounded-2xl bg-surface p-6 text-center text-sm text-muted">Nothing linked yet</p> : (
          <ul className="max-h-[28rem] overflow-y-auto lg:max-h-[calc(100dvh-10rem)] overscroll-contain rounded-2xl bg-surface [scrollbar-width:thin]">
            {/* Dated before it starts (booked early): its own group at the end, since they're not on any of its days. */}
            {[linked.filter((r) => r.date >= startDate), linked.filter((r) => r.date < startDate)].map((rows, i) => rows.length > 0 && (
              <Fragment key={i}>
                {i === 1 && <li className="border-t border-line px-4 pb-1 pt-4 text-sm font-semibold text-muted first:border-t-0">Before</li>}
                {rows.map((r) => row(r,
                  <button type="button" aria-label={`Take out ${r.description || r.type}`} title="Take out" disabled={pending} onClick={() => run([r.id], null)}
                    className={`${iconBtn} text-muted hover:bg-line/60 hover:text-ink`}><Icon size={12} d="M4 10h12" /></button>))}
              </Fragment>
            ))}
          </ul>
        )}
        {message && <p role="status" className="mt-2 text-sm text-[var(--danger)]">{message}</p>}
      </section>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-8">
      <section>
        <h2 className="mb-2 font-semibold">Add transactions</h2>
        <label className="flex h-11 items-center gap-2 rounded-xl bg-surface px-3 shadow-[inset_0_0_0_1px_var(--line)] focus-within:shadow-[inset_0_0_0_1.5px_var(--ink)]">
          <Icon size={16} d="M9 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM13.5 13.5L17 17" />
          <input type="search" placeholder="Search by name or amount" onChange={(e) => search(e.target.value)}
            className="h-full min-w-0 flex-1 bg-transparent text-base outline-none" />
        </label>
        {/* Open before you type: the newest unlinked ones, scrolling inside its own box. */}
        <ul className="mt-2 max-h-80 overflow-y-auto overscroll-contain rounded-2xl bg-surface [scrollbar-width:thin]">
          {list.length === 0 ? <li className="p-4 text-center text-sm text-muted">No matches</li>
            : list.map((r) => row(r, <button type="button" aria-label={`Add ${r.description || r.type}`} disabled={pending} onClick={() => run([r.id], groupId)}
                className={`${iconBtn} bg-ink text-canvas`}><Icon size={12} d="M10 4v12M4 10h12" /></button>))}
        </ul>
      </section>

      {suggested.length > 0 && (
        <section>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <h2 className="mr-auto font-semibold">In these dates <span className="font-normal text-muted tabular-nums">{suggested.length}</span></h2>
            <button type="button" onClick={() => setPicked(allPicked ? new Set() : new Set([...picked, ...shown.map((r) => r.id)]))}
              className={`${pill} text-muted hover:bg-line/60 hover:text-ink`}>{allPicked ? "Clear" : "Select all"}</button>
            <button type="button" disabled={pending || picked.size === 0} onClick={() => run([...picked], groupId)}
              className={`${pill} bg-ink text-canvas disabled:opacity-40`}>Link {picked.size || ""}</button>
          </div>
          <ul className="rounded-2xl bg-surface/70">
            {shown.map((r) => row(r,
              <input type="checkbox" aria-label={`Link ${r.description || r.type}`} checked={picked.has(r.id)} onChange={() => toggle(r.id)}
                className="size-4 shrink-0 accent-[var(--ink)] pointer-coarse:size-6" />))}
          </ul>
          {suggested.length > CAP && (
            <button type="button" onClick={() => setAll(!all)} className={`${pill} mt-2 text-muted hover:bg-line/60 hover:text-ink`}>
              {all ? "Show fewer" : `Show all ${suggested.length}`}
            </button>
          )}
        </section>
      )}
      </div>

      <button type="button" onClick={() => confirm(`Delete this ${g.one.toLowerCase()}? Its transactions stay, just unlinked.`) && start(() => deleteGroup(groupId))}
        className="justify-self-start rounded-full px-3 py-2 text-sm text-muted hover:bg-[var(--danger)]/10 hover:text-[var(--danger)]">Delete {g.one.toLowerCase()}</button>
    </div>
  );
}
