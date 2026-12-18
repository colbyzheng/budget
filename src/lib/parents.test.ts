import { expect, it } from "vitest";
import { parentChoices, rankParents } from "./parents";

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

it("keeps the already-linked expense as a choice even when nobody owes on it", () => {
  const owed = [{ id: "dinner", date: "2026-11-28", description: "dinner", owedBy: "Sam", owedCents: 4000, reimbursedCents: 0 }];
  const linked = { id: "tickets", date: "2026-04-02", description: "Spring Fling tickets" };
  expect(parentChoices(owed, 2000, linked).map((p) => p.id)).toEqual(["tickets", "dinner"]);
  expect(parentChoices(owed, 2000, { ...linked, id: "dinner" }).map((p) => p.id)).toEqual(["dinner"]);
});
