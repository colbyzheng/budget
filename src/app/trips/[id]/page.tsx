import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { listTransactions, spendingSums } from "@/db/queries";
import { getTrip, unlinkedDuring } from "@/db/trips";
import { formatCents } from "@/lib/money";
import { requireUserId } from "@/lib/session";
import { spendingBy, totalSpent } from "@/lib/spending";
import { Donut } from "../../dashboard/donut";
import { card, cardTitle, splitCents } from "../../dashboard/ui";
import { tripDates, tripDays } from "../ui";
import { TripLinks } from "./trip-links";

async function Trip({ params }: { params: PageProps<"/trips/[id]">["params"] }) {
  const userId = await requireUserId();
  const { id } = await params;
  const trip = await getTrip(userId, id);
  if (!trip) notFound();
  const [sums, linked, suggested] = await Promise.all([
    spendingSums(userId, "1900-01-01", "9999-12-31", trip.id), // linked ones, even if dated outside the trip (a flight booked early)
    listTransactions(userId, { tripId: trip.id }),
    unlinkedDuring(userId, trip.startDate, trip.endDate),
  ]);
  const total = totalSpent(sums);
  const days = tripDays(trip.startDate, trip.endDate);
  const [dollars, cents] = splitCents(total);

  // Each trip day's spending, for the bars. Linked spending before the trip (booking) is its own first bar.
  const dates = Array.from({ length: days }, (_, i) => new Date(Date.parse(`${trip.startDate}T12:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10));
  const before = totalSpent(sums.filter((s) => s.date < trip.startDate));
  const perDay = dates.map((d) => totalSpent(sums.filter((s) => s.date === d)));
  const bars = [...(before ? [{ label: "Before", cents: before }] : []), ...perDay.map((c, i) => ({ label: String(Number(dates[i].slice(8))), cents: c }))];
  const max = Math.max(1, ...bars.map((b) => b.cents));

  return (
    <>
      <p className="text-muted">{tripDates(trip.startDate, trip.endDate)} · {days} day{days === 1 ? "" : "s"}</p>
      <p className="amount mt-4 text-[clamp(2.75rem,7vw,4rem)] font-bold leading-none tracking-[-0.035em]">
        {dollars}<span className="text-[0.45em] font-semibold tracking-normal text-muted">{cents}</span>
      </p>
      <p className="mt-2 text-muted"><span className="amount font-medium text-ink">{formatCents(Math.round(total / days))}</span> a day</p>

      <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
        <Donut categories={spendingBy(sums, "category")} />
        <section className={card}>
          <h2 className={cardTitle}>Day by day</h2>
          <div className="mt-4 flex h-40 items-end gap-1" data-no-swipe>
            {bars.map((b) => (
              <div key={b.label} className="flex h-full min-w-0 flex-1 flex-col items-center gap-1" title={`${b.label}: ${formatCents(b.cents)}`}>
                <div className="flex w-full flex-1 items-end">
                  <div className="w-full rounded-md bg-[var(--cat-food)]" style={{ height: `${Math.max(2, (Math.max(0, b.cents) / max) * 100)}%` }} />
                </div>
                <span className="text-[10px] text-muted">{b.label}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="mt-8">
        <TripLinks tripId={trip.id} linked={linked} suggested={suggested} />
      </div>
    </>
  );
}

async function Title({ params }: { params: PageProps<"/trips/[id]">["params"] }) {
  const userId = await requireUserId();
  const trip = await getTrip(userId, (await params).id);
  return <>{trip?.name ?? "Trip"}</>;
}

export default function TripPage({ params }: PageProps<"/trips/[id]">) {
  return (
    <main className="mx-auto w-full max-w-[90rem] px-4 pb-24 pt-8 sm:px-6 lg:px-10">
      <Link href="/trips" className="pressable -ml-2 inline-flex rounded-full px-2 py-1 text-sm text-muted hover:text-ink">‹ Trips</Link>
      <h1 className="mt-2 text-3xl font-bold tracking-tight"><Suspense fallback="Trip"><Title params={params} /></Suspense></h1>
      <Suspense fallback={<div className="mt-6 h-64 animate-pulse rounded-2xl bg-line/50" />}><Trip params={params} /></Suspense>
    </main>
  );
}
