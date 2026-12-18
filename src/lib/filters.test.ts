import { expect, it } from "vitest";
import { monthRange, parseFilters, recentMonths } from "./filters";

it("reads valid filters from the address and ignores junk", () => {
  expect(parseFilters({ month: "2026-13", type: "refund", account: "savor", subcategory: "boba" }))
    .toEqual({ month: undefined, accountId: "savor", categoryId: undefined, subcategoryId: undefined, type: undefined, q: undefined });
  expect(parseFilters({ flow: "in" }).flow).toBe("in");
  expect(parseFilters({ flow: "sideways" }).flow).toBeUndefined();
  expect(monthRange("2026-12")).toEqual(["2026-12-01", "2027-01-01"]);
  expect(recentMonths("2026-01-15", 2)).toEqual([{ id: "2026-01", name: "Jan 2026" }, { id: "2025-12", name: "Dec 2025" }]);
});
