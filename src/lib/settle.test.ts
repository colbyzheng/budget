import { expect, it } from "vitest";
import { isSettled } from "./settle";

it("settles once paybacks cover the owed share, or when marked by hand", () => {
  expect(isSettled({ owedCents: 3000, reimbursedCents: 2000 })).toBe(false); // $30 owed of a $40 dinner, $20 back
  expect(isSettled({ owedCents: 3000, reimbursedCents: 3000 })).toBe(true); // the share is covered, not the $40
  expect(isSettled({ owedCents: 3000, reimbursedCents: 3500 })).toBe(true); // paid back extra still counts
  expect(isSettled({ owedCents: 3000, reimbursedCents: 0, settledAt: new Date() })).toBe(true); // paid in cash
});
