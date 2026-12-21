// Shared look for the table's small controls (filters, bulk bar).
// A select still on its blank "All …" choice shows grey, like a placeholder (Colby, Dec 4).
export const box =
  "h-9 rounded-full bg-surface px-3 text-sm shadow-[inset_0_0_0_1px_var(--line)] hover:shadow-[inset_0_0_0_1px_var(--muted)] " +
  "has-[option[value='']:checked]:text-muted";

// Floating bars (bulk edit, Undo) sit in a dock over the bottom of the page, so the table never jumps.
// On a phone the bar wraps inside the screen instead of running off both edges.
export const dock = "dock fixed inset-x-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-10 flex flex-col items-center gap-2 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2";
export const floatingBar = "flex max-w-full flex-wrap items-center justify-center gap-2 rounded-2xl px-3 py-2 text-sm shadow-[0_8px_24px_rgb(0_0_0/0.16)] sm:flex-nowrap sm:whitespace-nowrap sm:rounded-full";
