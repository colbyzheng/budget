"use client";

/** Any page that fails to load (most often: lost connection mid-visit) gets this instead of a blank screen.
 *  Retry fetches the page again; the nav above stays, so you're never stuck in the Home Screen app. */
export default function Error({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-3 px-6 py-24 text-center">
      <h1 className="text-xl font-semibold">Couldn&apos;t load this page</h1>
      <p className="text-muted">Check your connection, then try again.</p>
      <button type="button" onClick={() => retry()}
        className="mt-3 h-12 min-w-40 rounded-2xl bg-ink px-6 text-base font-semibold text-canvas">
        Retry
      </button>
    </main>
  );
}
