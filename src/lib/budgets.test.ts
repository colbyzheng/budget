import { expect, it } from "vitest";
import { budgetUse, limitsFor, safeToSpend } from "./budgets";

it("left = limit − (spent − paid back): $300 limit, $250 spent, $40 back → $90 left", () => {
  expect(budgetUse(30000, 25000 - 4000)).toEqual({ leftCents: 9000, used: 0.7 });
});

it("a limit carries into later months until changed; leftover doesn't", () => {
  const rows = [
    { categoryId: "food", month: "2026-10-01", limitCents: 30000 },
    { categoryId: "food", month: "2026-12-01", limitCents: 40000 },
  ];
  expect(limitsFor(rows, "2026-09").get("food")).toBeUndefined();
  expect(limitsFor(rows, "2026-11").get("food")).toBe(30000); // October's limit, not $300 + October's unspent
  expect(limitsFor(rows, "2027-01").get("food")).toBe(40000);
  expect(budgetUse(30000, 10000).leftCents).toBe(20000); // November starts fresh at $300 whatever October left
});

it("safe to spend: $750 − $400 spent − $50 of subs still due, over Dec 18–31 (14 days); over budget stops at $0/day", () => {
  expect(safeToSpend(40000, 5000, "2026-12-18")).toEqual({ leftCents: 30000, perDayCents: 2142 });
  expect(safeToSpend(80000, 0, "2026-12-31")).toEqual({ leftCents: -5000, perDayCents: 0 });
});
