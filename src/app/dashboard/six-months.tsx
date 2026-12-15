import Link from "next/link";
import { categoryColor, categoryRank } from "@/lib/category-color";
import { formatCents } from "@/lib/money";
import type { Spending } from "@/lib/spending";
import { card, cardTitle, monthName } from "./ui";

type Props = { month: string; months: { month: string; total: number; categories: Spending[] }[] };

/** The last six months side by side, stacked in category colours. Pick a month to open it. */
export function SixMonths({ month, months }: Props) {
  const top = Math.max(1, ...months.map((m) => m.total));
  return (
    <section className={card}>
      <h2 className={cardTitle}>Last six months</h2>
      <div className="mt-5 grid h-56 grid-cols-6 items-end gap-3">
        {months.map((m) => {
          const current = m.month === month;
          const parts = m.categories
            .filter((c) => c.spentCents > 0) // a category that got more back has no height
            .sort((a, b) => categoryRank(a.name) - categoryRank(b.name));
          const height = parts.reduce((t, c) => t + c.spentCents, 0);
          return (
            <Link key={m.month} href={`/?month=${m.month}`} aria-current={current ? "page" : undefined}
              className="pressable group flex h-full flex-col items-center justify-end gap-2 rounded-lg">
              <span className={`text-xs tabular-nums ${current ? "font-semibold text-ink" : "text-muted"}`}>
                {formatCents(m.total).replace(/\.\d\d$/, "")}
              </span>
              <div className={`flex w-full max-w-12 flex-col-reverse overflow-hidden rounded-md transition-opacity ${current ? "" : "opacity-55 group-hover:opacity-100"}`}
                style={{ height: `${(Math.max(height, 0) / top) * 75}%` }}
                title={parts.map((c) => `${c.name} ${formatCents(c.spentCents)}`).join("\n")}>
                {parts.map((c) => (
                  <div key={c.id} className="border-t border-surface first:border-t-0"
                    style={{ height: `${(c.spentCents / height) * 100}%`, background: categoryColor(c.name) }} />
                ))}
              </div>
              <span className={`text-sm ${current ? "font-semibold" : "text-muted"}`}>{monthName(m.month, true)}</span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
