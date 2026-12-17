"use client";
import { useRef, useState, useTransition } from "react";
import type { GroupKind } from "@/db/groups";
import { signedAmount } from "@/lib/money";
import type { TxnType } from "@/lib/txn-input";
import { Icon } from "../ui-icon";
import { deleteGroup, findToAdd, linkToGroup } from "./actions";
import { GROUP } from "./ui";

type Row = { id: string; date: string; description: string; type: TxnType; amountCents: number; account: string };
const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** Three ways in: the suggestions from its dates (ticked, one button), a search for anything else
 *  (a flight booked weeks early), and the linked list where any row can be taken out. */
export function GroupLinks({ kind, groupId, linked, suggested }: { kind: GroupKind; groupId: string; linked: Row[]; suggested: Row[] }) {
  const g = GROUP[kind];
  const [picked, setPicked] = useState<Set<string>>(new Set(suggested.map((r) => r.id))); // all ticked: most of them belong
  const [found, setFound] = useState<Row[] | null>(null);
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const run = (ids: string[], to: string | null) => start(async () => {
    const r = await linkToGroup(kind, ids, to);
    setMessage(r?.ok ? "" : r?.message ?? "");
    setPicked(new Set());
    setFound((f) => f?.filter((x) => !ids.includes(x.id)) ?? null);
  });
  const search = (q: string) => {
    clearTimeout(timer.current); // wait for a pause in typing
    timer.current = setTimeout(() => start(async () => setFound(q.trim() ? await findToAdd(kind, q) : null)), 250);
  };
  const toggle = (id: string) => setPicked((p) => { const n = new Set(p); if (!n.delete(id)) n.add(id); return n; });

  const row = (r: Row, action: React.ReactNode) => (
    <li key={r.id} className="reveal flex items-center gap-3 border-t border-line/60 px-4 py-3 text-sm first:border-t-0">
      {action}
      <span className="w-14 shrink-0 tabular-nums text-muted">{day(r.date)}</span>
      <span className="min-w-0 flex-1 truncate font-medium">{r.description || r.type}</span>
      <span className="hidden text-muted sm:inline">{r.account}</span>
      <span className={`amount w-24 text-right font-medium tabular-nums ${r.type === "expense" ? "" : "text-back"}`}>{signedAmount(r.type, r.amountCents)}</span>
    </li>
  );
  const iconBtn = "tap flex size-7 shrink-0 items-center justify-center rounded-full";

  return (
    <div className="grid gap-8">
      <section>
        <h2 className="mb-2 font-semibold">Add transactions</h2>
        <label className="flex h-11 items-center gap-2 rounded-xl bg-surface px-3 shadow-[inset_0_0_0_1px_var(--line)] focus-within:shadow-[inset_0_0_0_1.5px_var(--ink)]">
          <Icon size={16} d="M9 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM13.5 13.5L17 17" />
          <input type="search" placeholder="Search any transaction by name or amount" onChange={(e) => search(e.target.value)}
            className="h-full flex-1 bg-transparent text-base outline-none" />
        </label>
        {found && (
          <ul className="mt-2 rounded-2xl border border-line bg-surface">
            {found.length === 0 ? <li className="p-4 text-center text-sm text-muted">Nothing found that isn&apos;t already in a {g.one.toLowerCase()}.</li>
              : found.map((r) => row(r, <button type="button" aria-label={`Add ${r.description || r.type}`} disabled={pending} onClick={() => run([r.id], groupId)}
                  className={`${iconBtn} bg-ink text-canvas`}><Icon size={12} d="M10 4v12M4 10h12" /></button>))}
          </ul>
        )}
      </section>

      {suggested.length > 0 && (
        <section>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">In these dates, not linked yet</h2>
            <button type="button" disabled={pending || picked.size === 0} onClick={() => run([...picked], groupId)}
              className="pressable h-9 rounded-full bg-ink px-4 text-sm font-medium text-canvas disabled:opacity-40">
              Link {picked.size}
            </button>
          </div>
          <ul className="rounded-2xl border border-dashed border-muted/40 bg-surface/70">
            {suggested.map((r) => row(r,
              <input type="checkbox" aria-label={`Link ${r.description || r.type}`} checked={picked.has(r.id)} onChange={() => toggle(r.id)}
                className="size-4 accent-[var(--ink)] pointer-coarse:size-6" />))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="mb-2 font-semibold">In this {g.one.toLowerCase()}</h2>
        {linked.length === 0 ? <p className="rounded-2xl border border-line bg-surface p-6 text-center text-sm text-muted">Nothing linked yet. Search above, or pick it when you add a purchase.</p> : (
          <ul className="rounded-2xl border border-line bg-surface">
            {linked.map((r) => row(r,
              <button type="button" aria-label={`Take out ${r.description || r.type}`} title="Take out" disabled={pending} onClick={() => run([r.id], null)}
                className={`${iconBtn} text-muted hover:bg-line/60 hover:text-ink`}><Icon size={12} d="M4 10h12" /></button>))}
          </ul>
        )}
        {message && <p role="status" className="mt-2 text-sm text-[var(--danger)]">{message}</p>}
      </section>
      <button type="button" onClick={() => confirm(`Delete this ${g.one.toLowerCase()}? Its transactions stay, just unlinked.`) && start(() => deleteGroup(groupId))}
        className="justify-self-start rounded-full px-3 py-2 text-sm text-muted hover:bg-[var(--danger)]/10 hover:text-[var(--danger)]">Delete {g.one.toLowerCase()}</button>
    </div>
  );
}
