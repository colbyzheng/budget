import "server-only";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

export const PIN_TRIES = 5; // wrong PINs in a row before a lock
export const PIN_LOCK_MS = 5 * 60_000;

/** 4 to 8 digits. */
export const validPin = (pin: string) => /^\d{4,8}$/.test(pin);

/** "salt:hash". A fresh salt each time, so two people with 1234 don't share a hash. */
export function hashPin(pin: string): string {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(pin, salt, 32).toString("hex")}`;
}

/** Constant-time compare, so timing doesn't leak how many digits matched. */
export function pinMatches(pin: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  return timingSafeEqual(scryptSync(pin, salt, 32), Buffer.from(hash, "hex"));
}
