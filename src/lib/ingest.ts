// Auto-add (M12): the pure rules behind POST /api/ingest. The iPhone's Wallet automation posts each Apple Pay tap
// (amount, merchant, card); these turn that into a transaction. Colby's rules, Dec 24:
// the card name finds the account, the Rules pick the category (none = Review), and a repeat within a minute is one purchase.
import { guessType, type BankRow } from "./bank-import";
import { MAX_CENTS, parseCents } from "./money";
import { ruleFor, type Rule } from "./rules";

export const SOURCES = ["apple_pay"] as const; // alert texts (Venmo/Zelle) join later
export type Source = (typeof SOURCES)[number];

/** A checked event. `cents` uses a bank row's sign: money out is positive, money in negative. */
export type IngestEvent = { source: Source; card: string; merchant: string; cents: number; raw: Record<string, string> };

/** Shortcuts sends the amount as text: "$12.34", "12.34", "1,234.50", "USD 12.34"; a refund as "-$5.00".
 *  Returns signed cents (out positive), or null if it isn't a clear amount between 1 cent and MAX_CENTS.
 *  Commas must group thousands, so a European "12,34" is refused instead of being read as $1,234. */
export function parseAmount(text: string): number | null {
  let s = text.trim().replace(/\u2212/g, "-").replace(/\b[A-Z]{3}\b/g, "").replace(/\s+/g, "");
  const moneyIn = /^-|^\(.*\)$/.test(s);
  s = s.replace(/^[-+]|^\(|\)$/g, "").replace(/^\$/, "");
  if (s.includes(",") && !/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) return null;
  const cents = parseCents(s);
  if (!cents || cents > MAX_CENTS) return null;
  return moneyIn ? -cents : cents;
}

const clean = (v: unknown, max: number): string | null =>
  typeof v === "string" || typeof v === "number" ? String(v).replace(/\s+/g, " ").trim().slice(0, max + 1) : null;

/** Checks the posted JSON field by field. The error names the first bad field (no values echoed back). */
export function parseEvent(body: unknown): { ok: true; event: IngestEvent } | { ok: false; error: string } {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { ok: false, error: "bad_json" };
  const b = body as Record<string, unknown>;
  const source = b.source ?? "apple_pay";
  if (!SOURCES.includes(source as Source)) return { ok: false, error: "bad_source" };
  const amount = clean(b.amount, 30), card = clean(b.card, 80), merchant = clean(b.merchant ?? "", 200);
  const cents = amount && amount.length <= 30 ? parseAmount(amount) : null;
  if (cents === null) return { ok: false, error: "bad_amount" };
  if (!card || card.length > 80) return { ok: false, error: "bad_card" };
  if (merchant === null || merchant.length > 200) return { ok: false, error: "bad_merchant" };
  return { ok: true, event: { source: source as Source, card, merchant, cents, raw: { amount: amount!, card, merchant } } };
}

/** How card names are compared and remembered: lower case, single spaces. */
export const cardKey = (card: string) => card.toLowerCase().replace(/\s+/g, " ").trim();

// Words many cards and accounts share, so they can't decide a match: "Apple Card" is not "Apple Cash".
const FILLER = new Set(["card", "credit", "debit", "visa", "mastercard", "amex", "rewards", "the", "of", "apple", "cash", "checking", "savings"]);
const words = (name: string) => cardKey(name).split(/[^a-z0-9]+/).filter((w) => w && !FILLER.has(w));

/** The account a Wallet card name means: a mapping Colby saved, else the same name, else the one account sharing
 *  the most distinctive words with it ("Savor" → "CapOne Savor"). A tie or no such word = null: ask, never guess. */
export function matchCard(card: string, accounts: { id: string; name: string }[], saved: { card: string; accountId: string }[]): string | null {
  const key = cardKey(card);
  const known = saved.find((m) => m.card === key && accounts.some((a) => a.id === m.accountId));
  if (known) return known.accountId;
  const same = accounts.find((a) => cardKey(a.name) === key);
  if (same) return same.id;
  const mine = words(card);
  const scored = accounts.map((a) => ({ id: a.id, n: words(a.name).filter((w) => mine.includes(w)).length }))
    .filter((a) => a.n > 0).sort((x, y) => y.n - x.n);
  return scored.length && scored[0].n > (scored[1]?.n ?? 0) ? scored[0].id : null;
}

export const RETRY_MS = 60_000;
type Seen = { card: string; merchant: string; cents: number; at: number };

/** A Shortcut can fire twice for one tap: the same card, merchant and amount within a minute is one purchase. */
export const isRetry = (e: Seen, recent: Seen[], within = RETRY_MS) =>
  recent.some((r) => r.cents === e.cents && cardKey(r.card) === cardKey(e.card)
    && cardKey(r.merchant) === cardKey(e.merchant) && Math.abs(e.at - r.at) <= within);

/** The transaction an event becomes. Type: money out = expense, money in = payback or income (guessType, as CSV import).
 *  Category: only a Rule picks it; none = it goes in flagged for review. */
export function toTransaction(e: Pick<IngestEvent, "merchant" | "cents">, date: string, rules: Rule[]) {
  const row: BankRow = { date, description: e.merchant, cents: e.cents };
  const rule = ruleFor(e.merchant, rules);
  return { date, type: guessType(row), amountCents: Math.abs(e.cents), description: e.merchant,
    categoryId: rule?.categoryId ?? null, subcategoryId: rule?.subcategoryId ?? null, needsReview: !rule };
}

/** A fixed-window counter kept in memory: `hit(key)` is false once `max` calls landed inside `windowMs`.
 *  Per server instance, so it's a first brake on floods; the per-user limit in the database is the real one. */
export function limiter(max: number, windowMs: number, now = Date.now) {
  const seen = new Map<string, { n: number; until: number }>();
  return (key: string) => {
    const t = now();
    if (seen.size > 5000) for (const [k, v] of seen) if (v.until <= t) seen.delete(k);
    const cur = seen.get(key);
    if (!cur || cur.until <= t) return seen.set(key, { n: 1, until: t + windowMs }), true;
    return ++cur.n <= max;
  };
}
