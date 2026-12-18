// Auto-categorize rules (Dec 18). Colby's rule: a rule applies when the description contains its word
// (any case), and it only fills an empty category, never over one you picked.

export type Rule = { match: string; categoryId: string; subcategoryId: string | null };

/** The first rule whose word is in `description`; longer words first, so "SEPTA Regional" beats "SEPTA". */
export function ruleFor(description: string, rules: Rule[]): Rule | null {
  const d = description.toLowerCase();
  return [...rules].sort((a, b) => b.match.length - a.match.length)
    .find((r) => r.match.trim() && d.includes(r.match.trim().toLowerCase())) ?? null;
}

/** The category a new row should get: yours if you picked one, else a rule's, else none. */
export function categorize(row: { description: string; categoryId: string | null }, rules: Rule[]) {
  if (row.categoryId) return { categoryId: row.categoryId, subcategoryId: null, fromRule: false };
  const r = ruleFor(row.description, rules);
  return { categoryId: r?.categoryId ?? null, subcategoryId: r?.subcategoryId ?? null, fromRule: !!r };
}
