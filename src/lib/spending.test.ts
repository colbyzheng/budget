import { expect, test } from "vitest";
import { spendingByCategory } from "./spending";

test("reimbursements come off spending, and a category can go below zero", () => {
  expect(
    spendingByCategory([
      { categoryId: "f", category: "Food", type: "expense", cents: 2000 },
      { categoryId: "f", category: "Food", type: "reimbursement", cents: 5000 },
      { categoryId: "u", category: "Fun", type: "expense", cents: 1000 },
    ]),
  ).toEqual([
    { categoryId: "u", category: "Fun", expenseCents: 1000, reimbursedCents: 0, spentCents: 1000 },
    { categoryId: "f", category: "Food", expenseCents: 2000, reimbursedCents: 5000, spentCents: -3000 },
  ]);
});
