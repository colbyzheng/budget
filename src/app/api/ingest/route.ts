import { revalidatePath } from "next/cache";
import { keyOwner, recordEvent } from "@/db/ingest";
import { todayLocal } from "@/lib/dates";
import { limiter, parseEvent } from "@/lib/ingest";
import { bearerKey, hashKey, sameHash } from "@/lib/ingest-key";
import { monthNet, pushIfCrossed } from "@/lib/push";

// Auto-add (M12): the iPhone's Wallet automation posts each Apple Pay tap here.
// Signed in by its own key (Authorization: Bearer …), not the session cookie: a Shortcut has no browser session.
// Nothing about the request is logged: not the key, not the body.

const MAX_BODY = 2048; // an event is ~100 bytes
const perAddress = limiter(60, 60_000); // every caller, before any database work
const badKeys = limiter(10, 60_000); // wrong keys from one address: guessing stops here

const reply = (status: number, body: Record<string, unknown>, headers?: HeadersInit) =>
  Response.json(body, { status, headers: { "cache-control": "no-store", ...headers } });
/** Logs the error's name only (its text can quote the row), and tells the caller nothing more. */
const failed = (e?: unknown) => {
  console.error("ingest: failed", e instanceof Error ? e.name : "error");
  return reply(500, { ok: false, error: "server_error" });
};
const slow = () => reply(429, { ok: false, error: "rate_limited" }, { "retry-after": "60" });

/** The body as text, or null once it passes the cap (read in pieces, so a huge upload is never held in memory). */
async function readCapped(request: Request): Promise<string | null> {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY) return null;
  const reader = request.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  for (let size = 0; ;) {
    const { done, value } = await reader.read();
    if (done) break;
    if ((size += value.byteLength) > MAX_BODY) {
      reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

export async function POST(request: Request) {
  const address = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  if (!perAddress(address)) return slow();

  const key = bearerKey(request.headers.get("authorization"));
  const hash = key && hashKey(key);
  let owner;
  try {
    owner = hash ? await keyOwner(hash) : null;
  } catch (e) {
    return failed(e);
  }
  if (!hash || !owner || !sameHash(hash, owner.tokenHash))
    return badKeys(address) ? reply(401, { ok: false, error: "unauthorized" }) : slow();

  const text = await readCapped(request);
  if (text === null) return reply(413, { ok: false, error: "too_large" });
  let body: unknown;
  try { body = JSON.parse(text); } catch { return reply(400, { ok: false, error: "bad_json" }); }
  const parsed = parseEvent(body);
  if (!parsed.ok) return reply(400, { ok: false, error: parsed.error });

  let status, before;
  try {
    before = await monthNet(owner.userId); // read before the save, so the $500 alert compares before and after
    status = await recordEvent(owner.userId, parsed.event, todayLocal());
  } catch (e) {
    return failed(e);
  }
  if (status === "limited") return slow();
  if (status === "added" || status === "review") {
    revalidatePath("/", "layout"); // same as a manual add: every page sees it
    pushIfCrossed(owner.userId, before);
  } else if (status === "waiting") revalidatePath("/settings");
  return reply(200, { ok: true, status });
}
