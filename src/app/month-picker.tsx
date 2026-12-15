"use client";
import Form from "next/form";
import { recentMonths } from "@/lib/filters";

/** The dashboard's month, kept in the address (?month=2026-11) so a month can be bookmarked. */
export function MonthPicker({ month, today }: { month: string; today: string }) {
  return (
    <Form action="/">
      <select name="month" defaultValue={month} aria-label="Month"
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
        className="pressable -ml-2 cursor-pointer rounded-lg bg-transparent px-2 py-1 text-lg font-medium text-muted hover:bg-surface hover:text-ink">
        {recentMonths(today).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
      </select>
    </Form>
  );
}
