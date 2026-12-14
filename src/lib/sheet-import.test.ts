import { expect, it } from "vitest";
import { importIds, mapRow, type MappedRow } from "./sheet-import";

// Made-up rows in the sheet's format (no real data in the repo).
const row = (price: string, type: string, form = "Credit", description = "Test cafe") =>
  ({ date: "3/9/2026", price, type, form, description });

it("maps expenses, paybacks, and investing rows", () => {
  expect(mapRow(row("-$1,234.50", "Food"))).toMatchObject(
    { date: "2026-03-09", amountCents: 123450, type: "expense", account: "Credit (unspecified)", category: "Food" });
  expect(mapRow(row("$27.00", "Food", "Debit", "Pat Zelle"))).toMatchObject(
    { type: "reimbursement", account: "BofA Checking", category: "Food" });
  expect(mapRow(row("-$500.00", "Investing", "Debit", "HYSA"))).toMatchObject(
    { type: "transfer", account: "BofA Checking", toAccount: "Pibank HYSA", category: null });
  expect(mapRow(row("$600", "", "Debit", "Parent"))).toMatchObject({ type: "income", incomeSource: "family", category: null });
  expect(mapRow(row("-$10.005", "Fun"))).toMatchObject({ amountCents: 1001, rounded: true });
  expect(mapRow(row("-$5.00", "Investing", "Debit", "Mystery"))).toHaveProperty("error");
});

it("gives identical rows different ids, and the same ids on a re-run", () => {
  const septa = mapRow(row("-$2.90", "Transport")) as MappedRow;
  const ids = importIds([septa, septa]);
  expect(ids[0]).not.toBe(ids[1]);
  expect(importIds([septa, septa])).toEqual(ids);
});
