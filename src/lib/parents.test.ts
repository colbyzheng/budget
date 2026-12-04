import { expect, it } from "vitest";
import { rankParents } from "./parents";

it("drops settled expenses and puts the closest remaining amount first", () => {
  const e = (id: string, date: string, owed: number, paid: number) => ({
    id, date, description: id, owedBy: null, owedCents: owed, reimbursedCents: paid,
  });
  const ranked = rankParents(
    [e("settled", "2026-12-01", 2000, 2000), e("concert", "2026-12-03", 3500, 0), e("dinner", "2026-11-28", 4000, 2000)],
    2000,
  );
  expect(ranked.map((r) => r.id)).toEqual(["dinner", "concert"]);
});
