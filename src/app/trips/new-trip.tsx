"use client";
import { useActionState } from "react";
import { createTrip } from "./actions";

const input = "h-11 rounded-xl bg-surface px-3 text-base shadow-[inset_0_0_0_1px_var(--line)] outline-none focus:shadow-[inset_0_0_0_1.5px_var(--ink)]";

/** Name + dates. Saving opens the trip, where what you spent in those dates is waiting to be linked. */
export function NewTrip({ today }: { today: string }) {
  const [state, action, pending] = useActionState(createTrip, null);
  return (
    <form action={action} className="flex flex-wrap items-end gap-3 rounded-2xl border border-line bg-surface p-4">
      <label className="flex min-w-48 flex-1 flex-col gap-1.5 text-[13px] font-medium text-muted">Trip
        <input name="name" placeholder="Tokyo" required maxLength={80} className={input} /></label>
      <label className="flex flex-col gap-1.5 text-[13px] font-medium text-muted">From
        <input name="startDate" type="date" defaultValue={today} required className={input} /></label>
      <label className="flex flex-col gap-1.5 text-[13px] font-medium text-muted">To
        <input name="endDate" type="date" defaultValue={today} required className={input} /></label>
      <button disabled={pending} className="h-11 rounded-xl bg-ink px-5 font-semibold text-canvas disabled:opacity-50">{pending ? "Creating…" : "Create trip"}</button>
      {state && !state.ok && <p role="status" className="w-full text-sm text-[var(--danger)]">{state.message}</p>}
    </form>
  );
}
