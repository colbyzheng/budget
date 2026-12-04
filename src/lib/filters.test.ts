import { expect, it } from "vitest";
import { monthRange, parseFilters } from "./filters";

it("reads valid filters from the address and ignores junk", () => {
  expect(parseFilters({ month: "2026-13", type: "refund", account: "savor", subcategory: "boba" }))
    .toEqual({ month: undefined, accountId: "savor", categoryId: undefined, subcategoryId: undefined, type: undefined, q: undefined });
  expect(monthRange("2026-12")).toEqual(["2026-12-01", "2027-01-01"]);
});
