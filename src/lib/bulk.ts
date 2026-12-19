// Bulk edit: change account / category / subcategory on many rows at once.
// All-or-nothing (Colby, Dec 4): if any row would break a rule, nothing changes.
import type { TxnType } from "./txn-input";

export type BulkPatch = { accountId?: string; categoryId?: string; subcategoryId?: string };
export type BulkRow = { id: string; type: TxnType; toAccountId: string | null; categoryId: string | null };

/** Why this patch can't apply as a whole, or null if it can. */
export function patchError(patch: BulkPatch): string | null {
  if (!patch.accountId && !patch.categoryId && !patch.subcategoryId) return "Pick something to change.";
  if (patch.subcategoryId && !patch.categoryId) return "Pick the category along with the subcategory.";
  return null;
}

/** The rows that would break a rule under this patch (empty = safe to apply).
 *  `toSavings`: the patch's account is savings or investing, where expenses can't go. */
export function bulkConflicts<R extends BulkRow>(rows: R[], patch: BulkPatch, toSavings = false): R[] {
  return rows.filter(
    (r) =>
      (patch.accountId && r.toAccountId === patch.accountId) || // transfer would go X → X
      (toSavings && r.type === "expense") ||
      (patch.categoryId && r.type === "transfer"), // transfers have no category
  );
}
