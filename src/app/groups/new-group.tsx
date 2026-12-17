"use client";
import { useActionState } from "react";
import type { GroupKind } from "@/db/groups";
import { createGroup } from "./actions";
import { GROUP } from "./ui";

const input = "h-11 rounded-xl bg-surface px-3 text-base shadow-[inset_0_0_0_1px_var(--line)] outline-none focus:shadow-[inset_0_0_0_1.5px_var(--ink)]";
const label = "flex flex-col gap-1.5 text-[13px] font-medium text-muted";

/** Name + dates. Saving opens it, where what you spent in those dates is waiting to be linked. */
export function NewGroup({ kind, today }: { kind: GroupKind; today: string }) {
  const [state, action, pending] = useActionState(createGroup, null);
  const g = GROUP[kind];
  return (
    <form action={action} className="flex flex-wrap items-end gap-3 rounded-2xl border border-line bg-surface p-4">
      <input type="hidden" name="kind" value={kind} />
      <label className={`${label} min-w-48 flex-1`}>{g.one}
        <input name="name" placeholder={g.example} required maxLength={80} className={input} /></label>
      <label className={label}>From<input name="startDate" type="date" defaultValue={today} required className={input} /></label>
      <label className={label}>{kind === "chapter" ? "To (optional)" : "To"}
        <input name="endDate" type="date" defaultValue={kind === "event" ? today : undefined} required={kind === "event"} className={input} /></label>
      <button disabled={pending} className="h-11 rounded-xl bg-ink px-5 font-semibold text-canvas disabled:opacity-50">{pending ? "Creating…" : `Create ${g.one.toLowerCase()}`}</button>
      {state && !state.ok && <p role="status" className="w-full text-sm text-[var(--danger)]">{state.message}</p>}
    </form>
  );
}
