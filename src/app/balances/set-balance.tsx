"use client";
import { useActionState } from "react";
import { setBalance } from "./actions";

const input = "h-11 rounded-xl bg-surface px-3 text-base shadow-[inset_0_0_0_1px_var(--line)] outline-none focus:shadow-[inset_0_0_0_1.5px_var(--ink)]";
const label = "flex flex-col gap-1.5 text-[13px] font-medium text-muted";

/** Type the real balance from your bank's app; the page recounts from there (fixes drift, like a missed transaction). */
export function SetBalance({ accounts, today }: { accounts: { id: string; name: string }[]; today: string }) {
  const [state, action, pending] = useActionState(setBalance, null);
  return (
    <form action={action} className="flex flex-wrap items-end gap-3">
      <label className={`${label} min-w-48 flex-1`}>Account
        <select name="accountId" required defaultValue="" className={input}>
          <option value="" disabled>Choose account</option>
          {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select></label>
      <label className={label}>Balance<input name="balance" inputMode="decimal" placeholder="1250.00" className={`${input} w-36`} /></label>
      <label className={label}>On<input name="date" type="date" defaultValue={today} className={input} /></label>
      <button disabled={pending} className="h-11 rounded-xl bg-ink px-5 font-semibold text-canvas disabled:opacity-50">{pending ? "Saving…" : "Save balance"}</button>
      {state && <p role="status" className={`w-full text-sm ${state.ok ? "text-back" : "text-[var(--danger)]"}`}>{state.message}</p>}
    </form>
  );
}
