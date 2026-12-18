import Link from "next/link";
import { Suspense } from "react";
import { yearHighlights, yearIncome } from "@/db/features";
import { listGroups } from "@/db/groups";
import { spendingSums } from "@/db/queries";
import { categoryColor, categoryRank } from "@/lib/category-color";
import { todayLocal } from "@/lib/dates";
import { categoryHref } from "@/lib/filters";
import { formatCents, formatWhole } from "@/lib/money";
import { requireUserId } from "@/lib/session";
import { inMonth, spendingBy, totalSpent } from "@/lib/spending";
import { card, cardTitle, monthName, splitCents } from "../dashboard/ui";
import { Icon } from "../ui-icon";

export const metadata = { title: "Year in review · Budget" };
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

/** The year in one scroll (Dec 18): what you spent (net of paybacks, same rule as the dashboard), earned and
 *  kept; month by month with the biggest month marked; top categories; biggest purchases; events. */
async function Year({ searchParams }: PageProps<"/year">) {
  const userId = await requireUserId();
  const thisYear = todayLocal().slice(0, 4);
  const asked = one((await searchParams).year);
  const year = asked && /^\d{4}$/.test(asked) && asked <= thisYear ? asked : thisYear;
  const [sums, income, { biggest, count }, events] = await Promise.all([
    spendingSums(userId, `${year}-01-01`, `${Number(year) + 1}-01-01`), yearIncome(userId, year), yearHighlights(userId, year), listGroups(userId, "event"),
  ]);
  const spent = totalSpent(sums);
  const cats = spendingBy(sums, "category").filter((c) => c.spentCents > 0).sort((a, b) => b.spentCents - a.spentCents);
  const back = cats.reduce((t, c) => t + c.reimbursedCents, 0);
  // Each month's bar is stacked in category colours, in the same order as Home's month bars.
  const months = Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, "0")}`).map((m) => {
    const parts = spendingBy(inMonth(sums, m), "category").filter((c) => c.spentCents > 0).sort((a, b) => categoryRank(a.name) - categoryRank(b.name));
    return { m, cents: totalSpent(inMonth(sums, m)), parts, stacked: parts.reduce((t, c) => t + c.spentCents, 0) };
  });
  const tallest = Math.max(1, ...months.map((m) => m.stacked));
  // Every category when they fit; past 8, the top 7 and the rest summed, so the list still adds up to Spent.
  const rest = cats.slice(7);
  const where = cats.length <= 8 ? cats : [...cats.slice(0, 7), { id: "", name: "Everything else", spentCents: rest.reduce((t, c) => t + c.spentCents, 0) }];
  const active = months.filter((m) => m.cents > 0);
  const top = active.reduce((a, b) => (b.cents > a.cents ? b : a), active[0] ?? { m: `${year}-01`, cents: 0 });
  const yearEvents = events.filter((e) => e.startDate.startsWith(year) && e.spentCents > 0).sort((a, b) => b.spentCents - a.spentCents);
  const [dollars, cents] = splitCents(Math.max(0, spent));
  const prev = String(Number(year) - 1), next = String(Number(year) + 1);

  return (
    <>
      <nav className="mb-8 flex items-center gap-1">
        <Link href={`/year?year=${prev}`} aria-label={prev} className="pressable flex size-10 items-center justify-center rounded-full text-muted hover:bg-line/60 hover:text-ink"><Icon d="M12.5 5l-5 5 5 5" size={18} /></Link>
        <h1 className="text-3xl font-bold tracking-tight tabular-nums">{year}</h1>
        {year < thisYear && <Link href={`/year?year=${next}`} aria-label={next} className="pressable flex size-10 items-center justify-center rounded-full text-muted hover:bg-line/60 hover:text-ink"><Icon d="M7.5 5l5 5-5 5" size={18} /></Link>}
      </nav>

      <section className="grid gap-x-12 gap-y-6 sm:grid-cols-[auto_1fr] sm:items-end">
        <div>
          <p className="text-sm font-medium text-muted">Spent</p>
          <p className="amount text-[clamp(3.5rem,11vw,6.5rem)] font-bold leading-[0.9] tracking-[-0.045em] tabular-nums">
            {dollars}<span className="text-[0.4em] font-semibold tracking-normal text-muted">{cents}</span>
          </p>
          {back > 0 && <p className="amount mt-3 text-sm text-muted"><span className="font-medium text-back">+{formatCents(back)}</span> from friends</p>}
        </div>
        <dl className="flex flex-wrap gap-x-10 gap-y-3 sm:justify-end">
          <div><dt className="text-sm text-muted">Earned</dt><dd className="amount text-2xl font-semibold tabular-nums text-back">+{formatCents(income)}</dd></div>
          <div><dt className="text-sm text-muted">Kept</dt><dd className="amount text-2xl font-semibold tabular-nums">{formatCents(income - spent)}</dd></div>
          <div><dt className="text-sm text-muted">Transactions</dt><dd className="text-2xl font-semibold tabular-nums">{count}</dd></div>
        </dl>
      </section>

      <div className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-3">
      <section className={`${card} flex flex-col lg:col-span-2`}>
        <h2 className={cardTitle}>Month by month</h2>
        {/* Fills the card's height beside "Where it went" on desktop. */}
        <div className="mt-6 grid h-44 grid-cols-12 items-end gap-1.5 sm:gap-3 lg:h-auto lg:min-h-44 lg:flex-1">
          {months.map(({ m, cents: c, parts, stacked }) => (
            <Link key={m} href={`/?month=${m}`} className="group flex h-full flex-col justify-end gap-2 text-center" aria-label={`${monthName(m)}: ${formatCents(c)}`}>
              {m === top.m && c > 0 && <span className="amount text-[11px] font-semibold tabular-nums max-sm:hidden">{formatWhole(c)}</span>}
              {/* The biggest month in full colour; the rest softer until hovered. */}
              <span className={`slide flex w-full flex-col-reverse overflow-hidden rounded-md ${m === top.m ? "" : "opacity-55 group-hover:opacity-100"}`}
                style={{ height: `${(stacked / tallest) * 100}%`, minHeight: stacked > 0 ? 4 : 0 }}
                title={parts.map((p) => `${p.name} ${formatCents(p.spentCents)}`).join("\n")}>
                {parts.map((p) => <span key={p.id} className="block border-t border-surface first:border-t-0" style={{ height: `${(p.spentCents / stacked) * 100}%`, background: categoryColor(p.name) }} />)}
              </span>
              <span className="text-[11px] text-muted">{monthName(m, true).slice(0, 1)}<span className="max-sm:hidden">{monthName(m, true).slice(1)}</span></span>
            </Link>
          ))}
        </div>
        {top.cents > 0 && <p className="mt-4 text-sm text-muted">Biggest month: <span className="font-medium text-ink">{monthName(top.m)}</span>, <span className="amount">{formatCents(top.cents)}</span></p>}
      </section>

        <section className={card}>
          <h2 className={cardTitle}>Where it went</h2>
          <ol className="mt-4 space-y-3">
            {where.map((c) => {
              const body = (
                <>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="flex items-center gap-2 font-medium"><span aria-hidden className="size-2.5 rounded-full" style={{ background: categoryColor(c.name) }} />{c.name}</span>
                    <span className="amount tabular-nums">{formatCents(c.spentCents)} <span className="text-muted">{Math.round((c.spentCents / Math.max(1, spent)) * 100)}%</span></span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line/70"><div className="h-full rounded-full" style={{ width: `${Math.min(100, (c.spentCents / Math.max(1, cats[0].spentCents)) * 100)}%`, background: categoryColor(c.name) }} /></div>
                </>
              );
              // "Everything else" has no page of its own.
              return <li key={c.id || "rest"}>{c.id ? <Link href={categoryHref(c.id)} className="block">{body}</Link> : body}</li>;
            })}
          </ol>
        </section>
      </div>

      <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
        <section className={card}>
          <h2 className={cardTitle}>Biggest purchases</h2>
          <ol className="mt-3 divide-y divide-line">
            {biggest.map((b) => (
              <li key={b.id} className="flex items-baseline gap-3 py-2.5 text-sm">
                <span className="min-w-0 flex-1 truncate font-medium">{b.description || b.category}</span>
                <span className="shrink-0 text-xs text-muted">{new Date(`${b.date}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}</span>
                <span className="amount w-24 shrink-0 text-right tabular-nums">{formatCents(b.amountCents)}</span>
              </li>
            ))}
          </ol>
        </section>
          {yearEvents.length > 0 && (
            <section className={card}>
              <h2 className={cardTitle}>Events</h2>
              <ul className="mt-3 divide-y divide-line">
                {yearEvents.slice(0, 5).map((e) => (
                  <li key={e.id}><Link href={`/events/${e.id}`} className="flex items-baseline gap-3 py-2.5 text-sm hover:text-ink">
                    <span className="min-w-0 flex-1 truncate font-medium">{e.name}</span>
                    <span className="amount shrink-0 tabular-nums">{formatCents(e.spentCents)}</span>
                  </Link></li>
                ))}
              </ul>
            </section>
          )}
      </div>
    </>
  );
}

export default function YearPage(props: PageProps<"/year">) {
  return (
    <main className="mx-auto w-full max-w-[90rem] px-4 pb-24 pt-8 sm:px-6 lg:px-10">
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-line/50" />}><Year {...props} /></Suspense>
    </main>
  );
}
