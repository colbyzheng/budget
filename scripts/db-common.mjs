// Shared by the seed and the sheet import: Colby's accounts and categories, and who "me" is.

/** [name, kind] for every account. */
export const ACCOUNTS = [
  ["Capital One Savor", "credit"],
  ["BofA Unlimited Cash Rewards", "credit"],
  ["BofA Checking", "checking"],
  ["Cash", "cash"],
  ["Apple Cash", "wallet"],
  ["Venmo", "wallet"], // pays from its balance; when short, log a transfer BofA Checking → Venmo first
  ["WBL (ClinCard)", "prepaid"],
  ["Pibank HYSA", "savings"],
  ["Fidelity Brokerage", "investment"],
  ["Fidelity Roth IRA", "investment"],
  ["Credit (unspecified)", "legacy"],
];
export const CATEGORIES = ["Food", "Transport", "Event/Tickets", "Purchases", "Fun", "Subscriptions", "Gifts"];

/** The user id for the first email in ALLOWED_EMAILS (they must have signed in once).
 *  @param {import("postgres").Sql} sql */
export async function findUserId(sql) {
  const email = (process.env.ALLOWED_EMAILS ?? "").split(",")[0].trim().toLowerCase();
  const [u] = await sql`select id from "user" where lower(email) = ${email}`;
  if (!u) throw new Error("User not found. Sign in once first, then re-run.");
  return /** @type {string} */ (u.id);
}
