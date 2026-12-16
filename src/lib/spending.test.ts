import { expect, test } from "vitest";
import { addMonths, averageDays, cumulativeByDay, spendingBy, type SpendingSum, weekdayAverages } from "./spending";

const sum = (date: string, categoryId: string, type: SpendingSum["type"], cents: number): SpendingSum =>
  ({ date, categoryId, category: categoryId, accountId: "a", account: "Card", type, cents });

test("reimbursements come off spending, and a category can go below zero", () => {
  expect(
    spendingBy([
      sum("2026-11-02", "Food", "expense", 2000),
      sum("2026-11-03", "Food", "reimbursement", 5000),
      sum("2026-11-04", "Fun", "expense", 1000),
    ], "category"),
  ).toEqual([
    { id: "Fun", name: "Fun", expenseCents: 1000, reimbursedCents: 0, spentCents: 1000 },
    { id: "Food", name: "Food", expenseCents: 2000, reimbursedCents: 5000, spentCents: -3000 },
  ]);
});

test("running total by day covers the whole month, and months roll over the year", () => {
  const days = cumulativeByDay([sum("2026-02-01", "Food", "expense", 500), sum("2026-02-03", "Food", "reimbursement", 200)], "2026-02");
  expect(days).toHaveLength(28);
  expect(days.slice(0, 4)).toEqual([500, 500, 300, 300]);
  expect(addMonths("2026-01", -1)).toBe("2025-12");
});

test("3-month average: a short month holds its total for the days it doesn't have", () => {
  expect(averageDays([[100, 200, 300], [300, 300], [200, 400, 600]])).toEqual([200, 300, 400]);
});

test("weekdayAverages divides each weekday's spending by how many of that weekday the range had", () => {
  const sum = (date: string, cents: number) => ({ date, cents, type: "expense" as const, categoryId: "c", category: "Food", accountId: "a", account: "Card" });
  // Dec 1–14, 2026: two of every weekday. Both Tuesdays (Dec 1, 8) spent; Wednesdays none.
  const avg = weekdayAverages([sum("2026-12-01", 1000), sum("2026-12-08", 3000)], "2026-12-01", "2026-12-14");
  expect(avg[2]).toBe(2000);
  expect(avg[3]).toBe(0);
});
