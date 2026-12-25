import Link from "next/link";
import { FORWARD } from "../nav";
import { Suspense } from "react";
import { listGroups, type GroupKind } from "@/db/groups";
import { todayLocal } from "@/lib/dates";
import { formatCents } from "@/lib/money";
import { requireUserId } from "@/lib/session";
import { Hero, type Stat } from "../hero";
import { NewGroup } from "./new-group";
import { GROUP, groupDates, groupDays } from "./ui";

const title = (kind: GroupKind, button?: React.ReactNode) => (
  <div className="mb-8 flex items-center justify-between gap-4">
    <h1 className="text-3xl font-bold tracking-tight">{GROUP[kind].many}</h1>
    {button}
  </div>
);

/** The totals lead (Dec 18 scout): events = this year's events; chapters = every chapter. Then a card per group. */
async function List({ kind }: { kind: GroupKind }) {
  const userId = await requireUserId();
  const today = todayLocal();
  const groups = await listGroups(userId, kind);
  const g = GROUP[kind];
  const year = today.slice(0, 4);
  const counted = kind === "event" ? groups.filter((t) => t.startDate.startsWith(year)) : groups;
  const spent = counted.reduce((t, x) => t + x.spentCents, 0);
  const earned = counted.reduce((t, x) => t + x.earnedCents, 0);
  const biggest = Math.max(0, ...counted.map((x) => x.spentCents));
  const stats: Stat[] = kind === "event"
    ? [{ label: "Events", value: counted.length }, { label: "Biggest", value: formatCents(biggest) },
      { label: "Average", value: formatCents(Math.round(spent / Math.max(1, counted.length))) }]
    : [{ label: "Chapters", value: counted.length }, { label: "Earned", value: `+${formatCents(earned)}`, back: true },
      { label: "Kept", value: formatCents(earned - spent) }];
  return (
    <>
      {title(kind, <NewGroup kind={kind} today={today} />)}
      <Hero label={kind === "event" ? `Spent on events in ${year}` : "Spent across chapters"} cents={spent} stats={stats} />
      {groups.length === 0 ? <p className="mt-16 text-center text-muted">No {g.many.toLowerCase()} yet</p> : (
        <ul className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 xl:grid-cols-3">
          {groups.map((t) => {
            const now = t.startDate <= today && (!t.endDate || today <= t.endDate);
            return (
              <li key={t.id} className="reveal">
                <Link href={`${g.base}/${t.id}`} transitionTypes={FORWARD} className="pressable block h-full rounded-2xl border border-line bg-surface p-5 hover:border-muted/50 sm:p-6">
                  <div className="flex items-baseline justify-between gap-3">
                    <h2 className="truncate text-lg font-semibold">{t.name}</h2>
                    {now && <span className="rounded-full bg-ink px-2 py-0.5 text-xs font-medium text-canvas">Now</span>}
                  </div>
                  <p className="text-sm text-muted">{groupDates(t.startDate, t.endDate)}</p>
                  <p className="amount mt-4 text-3xl font-bold tracking-tight tabular-nums">{formatCents(t.spentCents)}</p>
                  <p className="text-sm text-muted">
                    <span className="amount">{formatCents(Math.round(t.duringCents / groupDays(t.startDate, t.endDate, today)))}</span> a day · {t.count} transaction{t.count === 1 ? "" : "s"}
                    {t.earnedCents > 0 && <> · <span className="amount font-medium text-back">+{formatCents(t.earnedCents)}</span></>}
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

export function GroupList({ kind }: { kind: GroupKind }) {
  return (
    <main className="mx-auto w-full max-w-[90rem] px-4 pb-24 pt-8 sm:px-6 lg:px-10">
      <Suspense fallback={<>{title(kind)}<div className="h-64 animate-pulse rounded-2xl bg-line/50" /></>}><List kind={kind} /></Suspense>
    </main>
  );
}
