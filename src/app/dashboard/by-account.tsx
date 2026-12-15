import { formatCents } from "@/lib/money";
import type { Spending } from "@/lib/spending";
import { card, cardTitle } from "./ui";

/** Where the month's spending was paid from, like the sheet's "form" totals. Neutral grey: colour means category. */
export function ByAccount({ accounts }: { accounts: Spending[] }) {
  const longest = Math.max(1, ...accounts.map((a) => a.spentCents));
  return (
    <section className={card}>
      <h2 className={cardTitle}>Paid from</h2>
      {accounts.length === 0 && <p className="mt-4 text-sm text-muted">No spending this month.</p>}
      <ul className="mt-4 space-y-4">
        {accounts.map((a) => (
          <li key={a.id}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span>{a.name}</span>
              <span className={`amount tabular-nums ${a.spentCents < 0 ? "text-back" : ""}`}>
                {a.spentCents < 0 ? `+${formatCents(-a.spentCents)} back` : formatCents(a.spentCents)}
              </span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line/70">
              <div className="h-full rounded-full bg-muted/70" style={{ width: `${(Math.max(a.spentCents, 0) / longest) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
