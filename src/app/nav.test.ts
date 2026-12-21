import { describe, expect, it } from "vitest";
import { mainTab } from "./nav";

describe("mainTab", () => {
  it("maps Import to More but Transactions to itself", () => {
    expect(mainTab("/transactions/import")).toBe("more");
    expect(mainTab("/transactions")).toBe("/transactions");
  });
});
