"use server";
import { searchEverything } from "@/db/features";
import { requireUserId } from "@/lib/session";

/** ⌘K: transactions, events and chapters matching what you typed (pages, accounts and categories are matched in the browser). */
export async function search(q: string) {
  const t = q.trim().slice(0, 100);
  if (t.length < 2) return { txns: [], groups: [] };
  return searchEverything(await requireUserId(), t);
}
