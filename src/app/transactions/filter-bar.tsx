"use client";
import Form from "next/form";
import { useState } from "react";
import type { Filters } from "@/lib/filters";
import { TXN_TYPES } from "@/lib/txn-input";

type Opt = { id: string; name: string };
type Props = { filters: Filters; accounts: Opt[]; categories: Opt[]; subcategories: (Opt & { categoryId: string })[] };

const box = "rounded border border-zinc-300 bg-transparent px-2 py-1 text-sm dark:border-zinc-700";

/** Filters live in the address (?month=…&account=…). Changing one re-submits, so the server re-queries. */
export function FilterBar({ filters, accounts, categories, subcategories }: Props) {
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
      <input type="month" name="month" defaultValue={filters.month} onChange={submit} className={box} />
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
