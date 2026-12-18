import { expect, test } from "vitest";
import { crossedWarning } from "./alerts";

test("only the save that goes from ≤ $500 to > $500 crosses", () => {
  expect(crossedWarning(49000, 50001)).toBe(true);
  expect(crossedWarning(50000, 50001)).toBe(true); // exactly $500 isn't over yet
  expect(crossedWarning(49000, 50000)).toBe(false);
  expect(crossedWarning(51000, 60000)).toBe(false); // already over: no repeat
  expect(crossedWarning(60000, 40000)).toBe(false);
});
