"use client";
import Form from "next/form";
import { recentMonths } from "@/lib/filters";

/** The dashboard's month, kept in the address (?month=2026-11) so a month can be bookmarked. */
export function MonthPicker({ month, today }: { month: string; today: string }) {
  return (
    <Form action="/">
      <select name="month" defaultValue={month} aria-label="Month"
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
        className="-ml-1 rounded bg-transparent px-1 text-2xl font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-900">
        {recentMonths(today).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
      </select>
    </Form>
  );
}
