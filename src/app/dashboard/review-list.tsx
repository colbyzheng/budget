"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import type { ReviewRow } from "@/db/ingest";
import { signedAmount } from "@/lib/money";
import { bulkEditTransactions } from "../transactions/actions";
import { box } from "../transactions/ui";
import { card, cardTitle } from "./ui";

const SHOWN = 5;
const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** Home (M12): purchases the iPhone added that no rule could categorize. They already count; picking a category
 *  here files the row and it folds away. Not rendered at all when there's nothing to review. */
export function ReviewList({ rows, categories }: { rows: ReviewRow[]; categories: { id: string; name: string }[] }) {
  const [done, setDone] = useState<Set<string>>(new Set()); // filed rows, folding away until the page refreshes
  const [all, setAll] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const left = rows.length - rows.filter((r) => done.has(r.id)).length;
  if (rows.length === 0) return null;

  function file(id: string, categoryId: string) {
    setError(null);
    setDone((old) => new Set(old).add(id));
    startTransition(async () => {
      const result = await bulkEditTransactions([id], { categoryId });
      if (result?.ok) return;
      setDone((old) => { const next = new Set(old); next.delete(id); return next; });
      setError(result?.message ?? "Couldn't save.");
    });
  }

  return (
    <section className={`${card} mt-8`} aria-label="Review">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className={`${cardTitle} flex items-center gap-2`}>
          Review<span className="rounded-full bg-ink px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-canvas">{left}</span>
        </h2>
        {error && <p role="status" className="truncate text-sm text-[var(--danger)]">{error}</p>}
      </div>
      <ul className="mt-1.5 divide-y divide-line">
        {(all ? rows : rows.slice(0, SHOWN)).map((r) => (
          <li key={r.id} className={`flex flex-wrap items-center gap-x-4 gap-y-2 py-2.5 text-sm ${done.has(r.id) ? "row-out" : ""}`}>
            {/* Opens the row in Transactions, for anything beyond a category. */}
            <Link href={`/transactions?month=${r.date.slice(0, 7)}&open=${r.id}`} className="min-w-0 flex-1 basis-40 hover:text-ink">
              <span className="block truncate font-medium">{r.description || r.account}</span>
              <span className="block truncate text-xs text-muted">{day(r.date)} · {r.account}</span>
            </Link>
            <span className={`amount shrink-0 font-medium tabular-nums ${r.type === "expense" ? "" : "text-back"}`}>{signedAmount(r.type, r.amountCents).replace("−", "")}</span>
            <select aria-label={`Category for ${r.description || "this purchase"}`} defaultValue="" onChange={(e) => file(r.id, e.target.value)}
              className={`${box} w-44 max-sm:w-full pointer-coarse:h-11`}>
              <option value="" disabled hidden>Category</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </li>
        ))}
      </ul>
      {rows.length > SHOWN && !all && (
        <button type="button" onClick={() => setAll(true)} className="tap mt-2 rounded-full px-3 py-1 text-sm text-muted hover:bg-line/60 hover:text-ink">
          Show all {rows.length}
        </button>
      )}
    </section>
  );
}
