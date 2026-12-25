import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

// The auto-add key: 32 random bytes, shown once. Random enough that a plain SHA-256 is a safe thing to store
// (a slow hash like the PIN's scrypt is for short secrets people choose).
const SHAPE = /^bk_[A-Za-z0-9_-]{43}$/;

export const newKey = () => `bk_${randomBytes(32).toString("base64url")}`;
export const hashKey = (key: string) => createHash("sha256").update(key).digest("hex");

/** "Bearer bk_…" → the key, or null when the header isn't one of ours (so junk never reaches the database). */
export function bearerKey(header: string | null): string | null {
  const key = header?.match(/^Bearer\s+(\S+)$/i)?.[1];
  return key && SHAPE.test(key) ? key : null;
}

/** Constant-time compare of two hex hashes, so timing doesn't leak how much matched. */
export function sameHash(a: string, b: string): boolean {
  const x = Buffer.from(a, "hex"), y = Buffer.from(b, "hex");
  return x.length === y.length && x.length > 0 && timingSafeEqual(x, y);
}
