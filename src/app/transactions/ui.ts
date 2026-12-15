// Shared look for the table's small controls (filters, bulk bar).
// A select still on its blank "All …" choice shows grey, like a placeholder (Colby, Dec 4).
export const box =
  "h-9 rounded-full bg-surface px-3 text-sm shadow-[inset_0_0_0_1px_var(--line)] hover:shadow-[inset_0_0_0_1px_var(--muted)] " +
  "has-[option[value='']:checked]:text-muted";

// Floating bars (bulk edit, Undo) sit in a dock over the bottom of the page, so the table never jumps.
export const dock = "dock fixed bottom-6 left-1/2 z-10 flex -translate-x-1/2 flex-col items-center gap-2";
export const floatingBar = "flex items-center gap-2 whitespace-nowrap rounded-full px-3 py-2 text-sm shadow-[0_8px_24px_rgb(0_0_0/0.16)]";
