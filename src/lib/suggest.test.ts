import { expect, it } from "vitest";
import { suggestCategory } from "./suggest";

const h = (description: string, categoryId: string, date: string, type: "expense" | "reimbursement" = "expense") => ({ type, description, categoryId, subcategoryId: null, date });
const history = [h("Boba Guys", "food", "2026-11-01"), h("Boba Guys Philly", "fun", "2026-10-01"), h("Bolt", "transport", "2026-12-01"), h("Boba Guys", "gifts", "2026-12-02", "reimbursement")];

it("prefers an exact match, then a newest same-start match, else nothing", () => {
  const s = (typed: string) => suggestCategory("expense", typed, history)?.categoryId ?? null;
  expect(s(" boba guys ")).toBe("food"); // exact beats the older prefix match; the newer reimbursement is ignored
  expect(s("Boba Guys Center City")).toBe("food");
  expect(s("Bo")).toBeNull(); // too short to guess
  expect(s("Uber")).toBeNull();
});
