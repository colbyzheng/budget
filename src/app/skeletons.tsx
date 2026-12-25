import { card } from "./dashboard/ui";

// Placeholders shaped like each main page, shown the moment you tap a tab (loading.tsx) and while the page's own
// data streams in (its Suspense fallback). Both use the same shapes, so nothing jumps between the two.
// Ink-tinted, so it shows on cards and on the backdrop photo alike. No radius here: each bone sets its own
// (rounded-lg by default via `b`), so a pill's rounded-full never fights a second radius class.
const bone = "animate-pulse bg-ink/10";
const b = `${bone} rounded-lg`;
/** The page frame every main page uses (same widths and padding as their <main>). */
export const pageFrame = "mx-auto w-full max-w-[90rem] px-4 pb-24 pt-8 sm:px-6 lg:px-10";

function MonthTitle() {
  return <div className="flex h-12 items-center gap-3"><div className={`${bone} size-8 rounded-full`} /><div className={`${b} h-9 w-56`} /></div>;
}

function Rows({ n }: { n: number }) {
  return (
    <div className="mt-5 space-y-4">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="flex items-center justify-between gap-4">
          <div className="space-y-2"><div className={`${b} h-4 w-32`} /><div className={`${b} h-3 w-24`} /></div>
          <div className={`${b} h-4 w-16`} />
        </div>
      ))}
    </div>
  );
}

export function HomeSkeleton() {
  return (
    <div aria-busy aria-label="Loading">
      <MonthTitle />
      <div className="mt-3 flex gap-2 overflow-hidden"><div className={`${bone} h-11 w-36 shrink-0 rounded-full`} /><div className={`${bone} h-11 w-52 shrink-0 rounded-full`} /><div className={`${bone} h-11 w-40 shrink-0 rounded-full`} /></div>
      <div className="mt-8 grid gap-4 lg:grid-cols-3">
        <div className={`${card} lg:col-span-2`}>
          <div className={`${b} h-4 w-20`} />
          <div className={`${b} mt-3 h-14 w-48`} />
          <div className={`${b} mt-4 h-4 w-64 max-w-full`} />
          <div className={`${b} mt-8 h-8 w-full`} />
          <Rows n={5} />
        </div>
        <div className={`${card} max-lg:hidden`}><div className={`${b} h-4 w-24`} /><div className={`${b} mt-6 h-56 w-full`} /></div>
      </div>
    </div>
  );
}

export function TransactionsSkeleton() {
  return (
    <div aria-busy aria-label="Loading">
      <MonthTitle />
      <div className="mt-4 grid grid-cols-4 gap-4 sm:flex sm:gap-6">{Array.from({ length: 4 }, (_, i) => <div key={i} className="space-y-2"><div className={`${b} h-4 w-full max-w-16 sm:w-16`} /><div className={`${b} h-5 w-full max-w-20 sm:w-20`} /></div>)}</div>
      <div className={`${bone} mt-6 h-12 w-full rounded-full sm:w-96`} />
      <div className="mt-3 flex gap-2"><div className={`${bone} h-11 w-28 rounded-full`} /><div className={`${bone} h-11 flex-1 rounded-full sm:max-w-md`} /></div>
      {[2, 3].map((n) => (
        <div key={n} className={`${card} mt-8`}><div className={`${b} h-5 w-28`} /><Rows n={n} /></div>
      ))}
    </div>
  );
}

export function BalancesSkeleton() {
  return (
    <div aria-busy aria-label="Loading">
      <div className={`${card} grid gap-6 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]`}>
        <div className="nw-panel space-y-4 rounded-xl p-4">
          <div className={`${b} h-4 w-20`} />
          <div className={`${b} h-12 w-52`} />
          <div className={`${bone} h-7 w-36 rounded-full`} />
          <div className={`${bone} mt-6 h-2 w-full rounded-full`} />
        </div>
        <div className={`${b} h-56 w-full`} />
      </div>
      <div className="mt-8 space-y-8">
        {[3, 2].map((n, i) => (
          <div key={i}>
            <div className={`${b} mb-3 h-6 w-28`} />
            <div className="grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-3">{Array.from({ length: n }, (_, j) => <div key={j} className={`${card} h-24 sm:h-28`}><div className={`${b} h-4 w-32`} /><div className={`${b} mt-4 h-6 w-24`} /></div>)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
