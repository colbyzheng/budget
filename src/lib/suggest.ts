// Category auto-suggest (Colby, Dec 4): learn from past descriptions.
// History is one entry per past description (its newest use), so "most recent" wins by construction.
export type PastEntry = { description: string; categoryId: string; subcategoryId: string | null; date: string };

const norm = (s: string) => s.trim().toLowerCase();

/** Exact match first ("boba guys"), else one that starts the same way ("Boba Guys Philly" ↔ "Boba Guys").
 *  Ties go to the newest. Under 3 letters is too vague to guess from. */
export function suggestCategory(typed: string, history: PastEntry[]): PastEntry | null {
  const t = norm(typed);
  if (t.length < 3) return null;
  const newest = (list: PastEntry[]) => list.reduce<PastEntry | null>((a, b) => (!a || b.date > a.date ? b : a), null);
  return newest(history.filter((h) => norm(h.description) === t))
    ?? newest(history.filter((h) => { const d = norm(h.description); return d.length >= 3 && (t.startsWith(d) || d.startsWith(t)); }));
}
