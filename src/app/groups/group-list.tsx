import Link from "next/link";
import { Suspense } from "react";
import { listGroups, type GroupKind } from "@/db/groups";
import { todayLocal } from "@/lib/dates";
import { formatCents } from "@/lib/money";
import { requireUserId } from "@/lib/session";
import { NewGroup } from "./new-group";
import { GROUP, groupDates, groupDays } from "./ui";

async function List({ kind }: { kind: GroupKind }) {
  const userId = await requireUserId();
  const today = todayLocal();
  const groups = await listGroups(userId, kind);
  const g = GROUP[kind];
  return (
    <>
      <NewGroup kind={kind} today={today} />
      {groups.length === 0 ? <p className="mt-10 text-center text-muted">{g.blurb}</p> : (
        <ul className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {groups.map((t) => {
            const now = t.startDate <= today && (!t.endDate || today <= t.endDate);
            return (
              <li key={t.id} className="reveal">
                <Link href={`${g.base}/${t.id}`} className="pressable block h-full rounded-2xl border border-line bg-surface p-5 hover:border-muted/50">
                  <div className="flex items-baseline justify-between gap-3">
                    <h2 className="text-lg font-semibold">{t.name}</h2>
                    {now && <span className="rounded-full bg-ink px-2 py-0.5 text-xs font-medium text-canvas">Now</span>}
                  </div>
                  <p className="text-sm text-muted">{groupDates(t.startDate, t.endDate)}</p>
                  <p className="amount mt-4 text-3xl font-bold tracking-tight tabular-nums">{formatCents(t.spentCents)}</p>
                  <p className="text-sm text-muted">
                    spent · <span className="amount">{formatCents(Math.round(t.spentCents / groupDays(t.startDate, t.endDate, today)))}</span> a day · {t.count} transaction{t.count === 1 ? "" : "s"}
                  </p>
                  {t.earnedCents > 0 && <p className="mt-1 text-sm"><span className="amount font-medium text-back">+{formatCents(t.earnedCents)}</span> <span className="text-muted">earned</span></p>}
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
      <h1 className="mb-2 text-3xl font-bold tracking-tight">{GROUP[kind].many}</h1>
      <p className="mb-6 max-w-2xl text-muted">{GROUP[kind].blurb}</p>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-line/50" />}><List kind={kind} /></Suspense>
    </main>
  );
}
