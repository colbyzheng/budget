import { expect, it } from "vitest";
import { suggestCategory } from "./suggest";

const h = (description: string, categoryId: string, date: string) => ({ description, categoryId, subcategoryId: null, date });
const history = [h("Boba Guys", "food", "2026-11-01"), h("Boba Guys Philly", "fun", "2026-10-01"), h("Bolt", "transport", "2026-12-01")];

it("prefers an exact match, then a newest same-start match, else nothing", () => {
  expect(suggestCategory(" boba guys ", history)?.categoryId).toBe("food"); // exact beats the older prefix match
  expect(suggestCategory("Boba Guys Center City", history)?.categoryId).toBe("food");
  expect(suggestCategory("Bo", history)).toBeNull(); // too short to guess
  expect(suggestCategory("Uber", history)).toBeNull();
});
