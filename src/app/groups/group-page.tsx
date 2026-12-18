import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { listTransactions, spendingSums } from "@/db/queries";
import { getGroup, searchUnlinked, unlinkedDuring, type GroupKind } from "@/db/groups";
import { todayLocal } from "@/lib/dates";
import { formatCents } from "@/lib/money";
import { requireUserId } from "@/lib/session";
import { spendingBy, totalSpent } from "@/lib/spending";
import { Donut } from "../dashboard/donut";
import { card, cardTitle, splitCents } from "../dashboard/ui";
import { GroupLinks } from "./group-links";
import { GROUP, groupDates, groupDays } from "./ui";

const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

async function Body({ kind, id }: { kind: GroupKind; id: Promise<string> }) {
  const userId = await requireUserId();
  const today = todayLocal();
  const group = await getGroup(userId, await id, kind);
  if (!group) notFound();
  const end = group.endDate ?? today;
  const filter = kind === "event" ? { eventId: group.id } : { chapterId: group.id };
  const [sums, linked, suggested, recent] = await Promise.all([
    spendingSums(userId, "1900-01-01", "9999-12-31", { kind, id: group.id }), // linked ones even if dated outside (a flight booked early)
    listTransactions(userId, filter, 1000),
    unlinkedDuring(userId, kind, group.startDate, end),
    searchUnlinked(userId, kind, ""),
  ]);
  const total = totalSpent(sums);
  // Linked purchases dated before the start count in the total but sit in their own "Before" group, not on the days.
  const before = totalSpent(sums.filter((s) => s.date < group.startDate));
  const cats = spendingBy(sums, "category");
  const earned = linked.filter((r) => r.type === "income").reduce((t, r) => t + r.amountCents, 0);
  const days = groupDays(group.startDate, group.endDate, today);
  const [dollars, cents] = splitCents(total);

  // Day by day for events; week by week for long chapters, so the bars stay readable.
  const step = days > 45 ? 7 : 1;
  const buckets = Array.from({ length: Math.ceil(days / step) }, (_, i) => addDays(group.startDate, i * step));
  const bars = buckets.map((b) => ({ label: String(Number(b.slice(8))), cents: totalSpent(sums.filter((s) => s.date >= b && s.date < addDays(b, step))) }));
  const max = Math.max(1, ...bars.map((b) => b.cents));

  return (
    <>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">{group.name}</h1>
      <p className="text-muted">{groupDates(group.startDate, group.endDate)} · {days} day{days === 1 ? "" : "s"}</p>
      <div className="mt-6 flex flex-wrap items-end gap-x-12 gap-y-4">
        <div>
          <p className="text-sm font-medium text-muted">Spent</p>
          <p className="amount text-[clamp(2.75rem,7vw,4rem)] font-bold leading-none tracking-[-0.035em]">
            {dollars}<span className="text-[0.45em] font-semibold tracking-normal text-muted">{cents}</span>
          </p>
          <p className="mt-2 text-muted"><span className="amount font-medium text-ink">{formatCents(Math.round((total - before) / days))}</span> a day</p>
        </div>
        {earned > 0 && (
          <div>
            <p className="text-sm font-medium text-muted">Earned</p>
            <p className="amount text-4xl font-bold tracking-tight text-back">+{formatCents(earned)}</p>
            <p className="mt-2 text-muted">Kept <span className="amount font-medium text-ink">{formatCents(earned - total)}</span></p>
          </div>
        )}
      </div>

      <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
        <Donut categories={cats} rows={cats.length} />
        <section className={card}>
          <div className="flex items-baseline justify-between gap-3">
            <h2 className={cardTitle}>{step === 1 ? "Day by day" : "Week by week"}</h2>
            {before !== 0 && <p className="text-sm text-muted">Before <span className="amount font-medium text-ink tabular-nums">{formatCents(before)}</span></p>}
          </div>
          <div className="mt-4 flex h-40 items-end gap-1" data-no-swipe>
            {bars.map((b, i) => (
              <div key={i} className="group flex h-full min-w-0 flex-1 flex-col items-center gap-1" title={`${b.label}: ${formatCents(b.cents)}`}>
                <div className="flex w-full flex-1 items-end">
                  <div className="w-full origin-bottom rounded-md bg-[var(--cat-food)] transition-transform duration-150 group-hover:scale-x-110 group-hover:brightness-110"
                    style={{ height: `${Math.max(2, (Math.max(0, b.cents) / max) * 100)}%` }} />
                </div>
                <span className="text-[10px] text-muted">{b.label}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="mt-10">
        <GroupLinks kind={kind} groupId={group.id} startDate={group.startDate} linked={linked} suggested={suggested} recent={recent} />
      </div>
    </>
  );
}

export function GroupPage({ kind, id }: { kind: GroupKind; id: Promise<string> }) {
  const g = GROUP[kind];
  return (
    <main className="mx-auto w-full max-w-[90rem] px-4 pb-24 pt-8 sm:px-6 lg:px-10">
      <Link href={g.base} className="pressable -ml-2 inline-flex rounded-full px-2 py-1 text-sm text-muted hover:text-ink">‹ {g.many}</Link>
      <Suspense fallback={<div className="mt-6 h-64 animate-pulse rounded-2xl bg-line/50" />}><Body kind={kind} id={id} /></Suspense>
    </main>
  );
}
