"use client";
import Form from "next/form";
import { useState } from "react";
import { recentMonths, type Filters } from "@/lib/filters";
import { TXN_TYPES } from "@/lib/txn-input";
import { box } from "./ui";

type Opt = { id: string; name: string };
type Props = { filters: Filters; today: string; accounts: Opt[]; categories: Opt[]; subcategories: (Opt & { categoryId: string })[] };

/** Filters live in the address (?month=…&account=…). Changing one re-submits, so the server re-queries. */
export function FilterBar({ filters, today, accounts, categories, subcategories }: Props) {
  const [categoryId, setCategoryId] = useState(filters.categoryId ?? "");
  const submit = (e: { currentTarget: { form: HTMLFormElement | null } }) => e.currentTarget.form?.requestSubmit();
  const pick = (name: string, label: string, opts: Opt[], value?: string) => (
    <select name={name} defaultValue={value ?? ""} onChange={submit} className={box}>
      <option value="">{label}</option>
      {opts.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
    </select>
  );
  const subs = subcategories.filter((s) => s.categoryId === categoryId);
  return (
    <Form action="/transactions" className="mb-3 flex flex-wrap items-center gap-2">
      {pick("month", "All months", recentMonths(today), filters.month)}
      {pick("account", "All accounts", accounts, filters.accountId)}
      {pick("type", "All types", TXN_TYPES.map((t) => ({ id: t, name: t })), filters.type)}
      <select name="category" value={categoryId} className={box}
        onChange={(e) => {
          setCategoryId(e.target.value);
          // The old subcategory belongs to the old category: clear it before submitting.
          const sub = e.currentTarget.form?.elements.namedItem("subcategory");
          if (sub instanceof HTMLSelectElement) sub.value = "";
          submit(e);
        }}>
        <option value="">All categories</option>
        {categories.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
      </select>
      {subs.length > 0 && pick("subcategory", "All subcategories", subs, filters.subcategoryId)}
      <input type="search" name="q" placeholder="Search description" defaultValue={filters.q} className={box} />
      <a href="/transactions" className="text-sm text-zinc-500 hover:underline">Reset</a>
    </Form>
  );
}
