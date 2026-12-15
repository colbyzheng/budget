import { expect, test } from "vitest";
import { spendingByCategory } from "./spending";

test("reimbursements come off spending, and a category can go below zero", () => {
  expect(
    spendingByCategory([
      { category: "Food", type: "expense", cents: 2000 },
      { category: "Food", type: "reimbursement", cents: 5000 },
      { category: "Fun", type: "expense", cents: 1000 },
    ]),
  ).toEqual([
    { category: "Fun", expenseCents: 1000, reimbursedCents: 0, spentCents: 1000 },
    { category: "Food", expenseCents: 2000, reimbursedCents: 5000, spentCents: -3000 },
  ]);
});
