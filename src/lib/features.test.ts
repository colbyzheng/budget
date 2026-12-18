import { expect, it } from "vitest";
import { guessType, newBankRows, parseBankCsv } from "./bank-import";
import { categorize } from "./rules";
import { findSubscriptions } from "./subscriptions";

it("imports only bank rows the app doesn't have: same amount within 3 days, one match each", () => {
  const bank = parseBankCsv("Posted Date,Reference Number,Payee,Address,Amount\n12/15/2026,1,SEPTA,PHILA,-2.90\n12/16/2026,2,SEPTA,PHILA,-2.90\n12/20/2026,3,REFUND,X,5.00")!;
  expect(bank.map((b) => b.cents)).toEqual([290, 290, -500]);
  // One $2.90 ride is in the app (2 days off); the second ride and the refund are new.
  expect(newBankRows(bank, [{ id: "a", date: "2026-12-17", cents: -290 }]).map((b) => b.date)).toEqual(["2026-12-16", "2026-12-20"]);
});

it("money in is income unless it clearly pays Colby back", () => {
  const row = (description: string, cents = -50000) => guessType({ date: "2026-12-01", description, cents });
  expect([row("ACME CORP PAYROLL"), row("Zelle payment from Sam"), row("VENMO CASHOUT"), row("Trader Joe's", 1250)])
    .toEqual(["income", "reimbursement", "reimbursement", "expense"]);
});

it("rules fill only empty categories; subscriptions need 3 monthly charges unless pinned", () => {
  const rules = [{ match: "septa", categoryId: "transport", subcategoryId: null }];
  expect(categorize({ description: "SEPTA T4OZ", categoryId: null }, rules).categoryId).toBe("transport");
  expect(categorize({ description: "SEPTA T4OZ", categoryId: "fun" }, rules).categoryId).toBe("fun");
  const spotify = ["2026-09-17", "2026-10-17", "2026-11-17"].map((date) => ({ date, description: "Spotify", cents: 741 }));
  const wawa = ["2026-11-01", "2026-11-03", "2026-11-09"].map((date) => ({ date, description: "Wawa", cents: 650 }));
  expect(findSubscriptions([...spotify, ...wawa]).map((s) => [s.name, s.next])).toEqual([["Spotify", "2026-12-17"]]);
  expect(findSubscriptions([...spotify, ...wawa], [{ key: "spotify", keep: false }, { key: "wawa", keep: true }]).map((s) => s.name)).toEqual(["Wawa"]);
});

it("a subscription whose next date passed with no new charge is due, then late; it doesn't roll forward", () => {
  const spotify = ["2026-09-17", "2026-10-17", "2026-11-17"].map((date) => ({ date, description: "Spotify", cents: 741 }));
  const at = (today: string) => findSubscriptions(spotify, [], today).map((s) => [s.next, s.status]);
  expect(at("2026-12-10")).toEqual([["2026-12-17", "upcoming"]]);
  expect(at("2026-12-18")).toEqual([["2026-12-17", "due"]]);
  expect(at("2026-12-25")).toEqual([["2026-12-17", "late"]]);
});
