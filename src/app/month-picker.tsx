"use client";
import Form from "next/form";
import { recentMonths } from "@/lib/filters";

/** The dashboard's month, kept in the address (?month=2026-11) so a month can be bookmarked. */
export function MonthPicker({ month, today, accountId }: { month: string; today: string; accountId?: string }) {
  return (
    <Form action="/">
      {accountId && <input type="hidden" name="account" value={accountId} />}
      <select name="month" defaultValue={month} aria-label="Month"
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
        className="pressable -ml-2 cursor-pointer rounded-lg bg-transparent px-2 py-1 text-2xl font-bold tracking-tight hover:bg-surface">
        {recentMonths(today).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
      </select>
    </Form>
  );
}
