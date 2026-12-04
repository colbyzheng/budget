import { describe, expect, it } from "vitest";
import { parseCents, splitOwed } from "./money";

describe("parseCents", () => {
  it("turns dollars into integer cents", () => {
    expect(parseCents(" $1,234.5 ")).toBe(123450);
    expect(parseCents("1.15")).toBe(115);
  });
  it("rejects letters, extra dots, 3 decimals, and negatives", () => {
    for (const bad of ["12a", "1.2.3", "12.345", "-5", ""]) expect(parseCents(bad)).toBeNull();
  });
});

describe("splitOwed", () => {
  it("rounds the others' share down so you absorb the extra cent", () => {
    expect(splitOwed(6000, 3)).toBe(4000);
    expect(splitOwed(1000, 3)).toBe(666);
  });
});
