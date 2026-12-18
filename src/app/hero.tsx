import { splitCents } from "./dashboard/ui";

// A number value is a count (not hidden with amounts); a string is money.
export type Stat = { label: string; value: React.ReactNode; back?: boolean };

/** Year in review's top (Dec 18 scout): one big number on the backdrop with small grey cents, an optional line under it,
 *  and a row of 2–4 smaller numbers (right-aligned on desktop, a grid on a phone). Shared so every page's hero matches. */
export function Hero({ label, cents, plus, under, stats }: {
  label: string; cents: number; plus?: boolean; under?: React.ReactNode; stats: Stat[];
}) {
  const [dollars, small] = splitCents(Math.abs(cents));
  return (
    <section className="grid gap-x-12 gap-y-6 sm:grid-cols-[auto_1fr] sm:items-end">
      <div className="min-w-0">
        <p className="mb-2 text-sm font-medium text-muted">{label}</p>
        <p className={`amount text-[clamp(3.5rem,11vw,6.5rem)] font-bold leading-[0.9] tracking-[-0.045em] tabular-nums ${plus ? "text-back" : ""}`}>
          {plus ? "+" : cents < 0 ? "−" : ""}{dollars}<span className="text-[0.4em] font-semibold tracking-normal text-muted">{small}</span>
        </p>
        {under && <div className="mt-3 text-sm text-muted">{under}</div>}
      </div>
      <dl className="grid grid-cols-3 gap-x-4 sm:flex sm:justify-end sm:gap-x-10">
        {stats.map((s) => (
          <div key={s.label} className="min-w-0">
            <dt className="truncate text-sm text-muted">{s.label}</dt>
            <dd className={`${typeof s.value === "number" ? "" : "amount"} truncate text-2xl font-semibold tabular-nums max-sm:text-lg ${s.back ? "text-back" : ""}`}>{s.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
