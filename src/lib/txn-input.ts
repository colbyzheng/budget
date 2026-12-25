// Checks submitted form fields against the M2 rules before saving.
// Strict (Colby, Dec 4): a field that doesn't belong to the type is an error, not silently dropped.
import { centsToInput, parseCents } from "./money";

export const TXN_TYPES = ["expense", "income", "transfer", "reimbursement"] as const;
export const INCOME_SOURCES = ["job", "financial_aid", "family", "other"] as const;
export type TxnType = (typeof TXN_TYPES)[number];
/** Expenses can't be paid from savings or investing (Colby, Dec 18). Income and reimbursements may go in. */
export const SAVING_KINDS = ["savings", "investment"] as const;
export const isSavingKind = (kind?: string) => SAVING_KINDS.some((k) => k === kind);

export type TxnInput = {
  date: string;
  amountCents: number;
  type: TxnType;
  accountId: string;
  toAccountId: string | null;
  categoryId: string | null;
  subcategoryId: string | null;
  description: string;
  incomeSource: (typeof INCOME_SOURCES)[number] | null;
  reimbursesId: string | null;
  owedCents: number | null;
  owedBy: string | null;
  splitPeople: number | null;
  eventId: string | null; // any type can be part of an event
  chapterId: string | null; // and of a chapter (an internship), at the same time
};

// Which type each optional field belongs to. A filled field outside its type is rejected.
const ONLY_FOR: Record<string, TxnType[]> = {
  toAccountId: ["transfer"],
  categoryId: ["expense", "income", "reimbursement"],
  subcategoryId: ["expense", "income", "reimbursement"],
  incomeSource: ["income"],
  reimbursesId: ["reimbursement"],
  owed: ["expense"],
  owedBy: ["expense"],
  people: ["expense"],
};

type Result = { ok: true; value: TxnInput } | { ok: false; error: string };

/** `review`: an auto-added expense still waiting for its category may be put back without one (Undo). */
export function parseTxnInput(f: Record<string, string | undefined>, review = false): Result {
  const get = (k: string) => f[k]?.trim() || null;
  const fail = (error: string): Result => ({ ok: false, error });

  const type = get("type") as TxnType | null;
  if (!type || !TXN_TYPES.includes(type)) return fail("Pick a type.");

  for (const [field, types] of Object.entries(ONLY_FOR))
    if (get(field) && !types.includes(type)) return fail(`"${field}" doesn't belong on a ${type}.`);

  const date = get("date");
  if (!date || !isRealDate(date)) return fail("Pick a valid date.");

  const amountCents = parseCents(f.amount ?? "");
  if (!amountCents) return fail("Amount must be more than $0, like 12.50.");

  const accountId = get("accountId");
  if (!accountId) return fail("Pick an account.");

  const toAccountId = get("toAccountId");
  if (type === "transfer" && !toAccountId) return fail("Pick where the money goes.");
  if (toAccountId === accountId) return fail("From and To must be different accounts.");

  const categoryId = get("categoryId");
  if (type === "expense" && !categoryId && !review) return fail("Expenses need a category.");
  const subcategoryId = get("subcategoryId");
  if (subcategoryId && !categoryId) return fail("Pick a category for that subcategory.");

  const incomeSource = get("incomeSource");
  if (incomeSource && !(INCOME_SOURCES as readonly string[]).includes(incomeSource))
    return fail("Unknown income source.");

  const owed = get("owed");
  const owedCents = owed ? parseCents(owed) : null;
  if (owed && (!owedCents || owedCents > amountCents))
    return fail("Owed must be more than $0 and at most the amount.");

  // Kept even if "owed" was then typed by hand (Colby, Dec 4), so editing shows the head count again.
  const people = get("people");
  const splitPeople = people ? Number(people) : null;
  if (people && (!owedCents || !Number.isInteger(splitPeople) || splitPeople! < 2))
    return fail("A split needs 2+ people and an owed amount.");

  return {
    ok: true,
    value: {
      date, amountCents, type, accountId, toAccountId, categoryId, subcategoryId,
      description: get("description") ?? "",
      incomeSource: incomeSource as TxnInput["incomeSource"],
      reimbursesId: get("reimbursesId"),
      owedCents,
      owedBy: get("owedBy"),
      splitPeople,
      eventId: get("eventId"),
      chapterId: get("chapterId"),
    },
  };
}

/** "2026-12-04" is real; "2026-13-45" is not (round-events through Date). */
function isRealDate(s: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;
}

/** The reverse of parseTxnInput: a saved row back into form fields (empty ones left out). */
export function toFields(t: TxnInput): Record<string, string> {
  const raw: Record<string, string | null> = {
    type: t.type, date: t.date, amount: centsToInput(t.amountCents),
    accountId: t.accountId, toAccountId: t.toAccountId,
    categoryId: t.categoryId, subcategoryId: t.subcategoryId,
    description: t.description, incomeSource: t.incomeSource, reimbursesId: t.reimbursesId,
    owed: t.owedCents == null ? null : centsToInput(t.owedCents), owedBy: t.owedBy,
    split: t.owedCents == null ? null : "1", // ticks "Split with others" so the owed fields show
    people: t.splitPeople?.toString() ?? null,
    eventId: t.eventId,
    chapterId: t.chapterId,
  };
  return Object.fromEntries(Object.entries(raw).filter((e): e is [string, string] => !!e[1]));
}
