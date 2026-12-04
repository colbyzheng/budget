import { describe, expect, it } from "vitest";
import { parseCents } from "./money";

describe("parseCents", () => {
  it("turns dollars into integer cents", () => {
    expect(parseCents(" $1,234.5 ")).toBe(123450);
    expect(parseCents("1.15")).toBe(115);
  });
  it("rejects letters, extra dots, 3 decimals, and negatives", () => {
    for (const bad of ["12a", "1.2.3", "12.345", "-5", ""]) expect(parseCents(bad)).toBeNull();
  });
});
