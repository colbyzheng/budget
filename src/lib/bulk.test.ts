import { expect, it } from "vitest";
import { bulkConflicts, patchError } from "./bulk";

const row = (id: string, type: "expense" | "transfer", toAccountId: string | null = null) =>
  ({ id, type, toAccountId, categoryId: null });

it("flags rows that would break, so the whole batch is rejected", () => {
  const rows = [row("boba", "expense"), row("payoff", "transfer", "savor"), row("hysa", "transfer", "pibank")];
  expect(bulkConflicts(rows, { accountId: "savor" }).map((r) => r.id)).toEqual(["payoff"]);
  expect(bulkConflicts(rows, { categoryId: "food" }).map((r) => r.id)).toEqual(["payoff", "hysa"]);
  expect(patchError({ subcategoryId: "boba" })).toMatch(/category/);
});
