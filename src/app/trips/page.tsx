import Link from "next/link";
import { Suspense } from "react";
import { listTrips } from "@/db/trips";
import { todayLocal } from "@/lib/dates";
import { formatCents } from "@/lib/money";
import { requireUserId } from "@/lib/session";
import { NewTrip } from "./new-trip";
import { tripDates, tripDays } from "./ui";

export const metadata = { title: "Trips · Budget" };

async function Trips() {
  const userId = await requireUserId();
  const today = todayLocal();
  const trips = await listTrips(userId);
  return (
    <>
      <NewTrip today={today} />
      {trips.length === 0 ? (
        <p className="mt-10 text-center text-muted">No trips yet. Name one and pick its dates above; what you spent in those dates can be linked to it.</p>
      ) : (
        <ul className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {trips.map((t) => {
            const now = t.startDate <= today && today <= t.endDate;
            return (
              <li key={t.id} className="reveal">
                <Link href={`/trips/${t.id}`} className="pressable block rounded-2xl border border-line bg-surface p-5 hover:border-muted/50">
                  <div className="flex items-baseline justify-between gap-3">
                    <h2 className="text-lg font-semibold">{t.name}</h2>
                    {now && <span className="rounded-full bg-ink px-2 py-0.5 text-xs font-medium text-canvas">Now</span>}
                  </div>
                  <p className="text-sm text-muted">{tripDates(t.startDate, t.endDate)}</p>
                  <p className="amount mt-4 text-3xl font-bold tracking-tight tabular-nums">{formatCents(t.spentCents)}</p>
                  <p className="text-sm text-muted">
                    <span className="amount">{formatCents(Math.round(t.spentCents / tripDays(t.startDate, t.endDate)))}</span> a day · {t.count} transaction{t.count === 1 ? "" : "s"}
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

export default function TripsPage() {
  return (
    <main className="mx-auto w-full max-w-[90rem] px-4 pb-24 pt-8 sm:px-6 lg:px-10">
      <h1 className="mb-6 text-3xl font-bold tracking-tight">Trips</h1>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-line/50" />}><Trips /></Suspense>
    </main>
  );
}
