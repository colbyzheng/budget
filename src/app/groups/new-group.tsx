"use client";
import { useActionState, useState } from "react";
import type { GroupKind } from "@/db/groups";
import { Modal } from "../modal";
import { createGroup } from "./actions";
import { GROUP } from "./ui";

const input = "h-11 w-full rounded-xl bg-surface px-3 text-base shadow-[inset_0_0_0_1px_var(--line)] outline-none focus:shadow-[inset_0_0_0_1.5px_var(--ink)]";
const label = "flex min-w-0 flex-col gap-1.5 text-[13px] font-medium text-muted";

/** "New event" / "New chapter": opens a sheet with name + dates. Saving opens it, where what you spent in those dates
 *  is waiting to be linked. The list stays the first thing on the page; the form only shows when asked for. */
export function NewGroup({ kind, today }: { kind: GroupKind; today: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(createGroup, null);
  const g = GROUP[kind];
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}
        className="pressable h-11 shrink-0 rounded-full bg-ink px-5 text-sm font-semibold text-canvas">New {g.one.toLowerCase()}</button>
      <Modal open={open} onClose={() => setOpen(false)}>
        <form action={action} className="grid gap-4">
          <h2 className="text-lg font-semibold">New {g.one.toLowerCase()}</h2>
          <input type="hidden" name="kind" value={kind} />
          <label className={label}>Name
            <input name="name" placeholder={g.example} required maxLength={80} className={input} /></label>
          <div className="grid grid-cols-2 gap-3">
            <label className={label}>From<input name="startDate" type="date" defaultValue={today} required className={input} /></label>
            <label className={label}>{kind === "chapter" ? "To (optional)" : "To"}
              <input name="endDate" type="date" defaultValue={kind === "event" ? today : undefined} required={kind === "event"} className={input} /></label>
          </div>
          {state && !state.ok && <p role="status" className="text-sm text-[var(--danger)]">{state.message}</p>}
          <button disabled={pending} className="pressable h-12 rounded-xl bg-ink font-semibold text-canvas disabled:opacity-50">{pending ? "Creating…" : `Create ${g.one.toLowerCase()}`}</button>
        </form>
      </Modal>
    </>
  );
}
