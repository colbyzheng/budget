import { describe, expect, it } from "vitest";
import { parseLayout } from "./widgets";

describe("parseLayout", () => {
  it("keeps a valid layout and rejects unknown, repeated or badly sized widgets", () => {
    expect(parseLayout([{ id: "pace", size: "m" }])).toEqual([{ id: "pace", size: "m" }]);
    expect(parseLayout([{ id: "hack", size: "m" }])).toBeNull();
    expect(parseLayout([{ id: "pace", size: "m" }, { id: "pace", size: "s" }])).toBeNull();
    expect(parseLayout([{ id: "pace", size: "xl" }])).toBeNull();
  });
});
