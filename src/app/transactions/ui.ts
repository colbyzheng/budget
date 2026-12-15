// Shared look for the table's small controls (filters, bulk bar).
// A select still on its blank "All …" choice shows grey, like a placeholder (Colby, Dec 4).
export const box =
  "rounded border border-zinc-300 bg-transparent px-2 py-1 text-sm dark:border-zinc-700 " +
  "has-[option[value='']:checked]:text-zinc-400";

// Floating bars (bulk edit, Undo) sit in a dock over the bottom of the page, so the table never jumps.
export const dock = "dock fixed bottom-6 left-1/2 z-10 flex -translate-x-1/2 flex-col items-center gap-2";
export const floatingBar = "flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm shadow-lg";
