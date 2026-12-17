"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getGroup, insertGroup, removeGroup, searchUnlinked, setGroup, type GroupKind } from "@/db/groups";
import { requireUserId } from "@/lib/session";

export type GroupState = { ok: boolean; message: string } | null;
const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
const kindOf = (k: unknown): GroupKind => (k === "chapter" ? "chapter" : "event");
const base = (k: GroupKind) => (k === "event" ? "/events" : "/chapters");
const refresh = () => revalidatePath("/", "layout"); // groups show on Home, Transactions and the Add panel

/** New event or chapter from the form. A chapter may leave the end empty (still going). Opens it afterwards. */
export async function createGroup(_prev: GroupState, data: FormData): Promise<GroupState> {
  const userId = await requireUserId();
  const kind = kindOf(data.get("kind"));
  const name = String(data.get("name") ?? "").trim().slice(0, 80);
  const startDate = String(data.get("startDate") ?? ""), endRaw = String(data.get("endDate") ?? "");
  const endDate = endRaw || null;
  if (!name) return { ok: false, message: kind === "event" ? "Give the event a name, like Tokyo." : "Give it a name, like Amazon internship." };
  if (!isDate(startDate)) return { ok: false, message: "Pick a start date." };
  if (kind === "event" && !endDate) return { ok: false, message: "Pick when the event ends." };
  if (endDate && (!isDate(endDate) || endDate < startDate)) return { ok: false, message: "The end has to be on or after the start." };
  const id = await insertGroup(userId, { kind, name, startDate, endDate });
  refresh();
  redirect(`${base(kind)}/${id}`);
}

export async function deleteGroup(id: string) {
  const userId = await requireUserId();
  const g = await getGroup(userId, String(id));
  if (!g) return;
  await removeGroup(userId, g.id);
  refresh();
  redirect(base(g.kind));
}

/** Link these transactions to a group, or unlink them from that kind of group (groupId null). */
export async function linkToGroup(kind: GroupKind, ids: string[], groupId: string | null): Promise<GroupState> {
  const userId = await requireUserId();
  kind = kindOf(kind);
  if (!Array.isArray(ids) || !ids.length || ids.length > 500 || !ids.every((x) => typeof x === "string"))
    return { ok: false, message: "Pick between 1 and 500 transactions." };
  if (groupId && !(await getGroup(userId, groupId, kind))) return { ok: false, message: "Not found." };
  await setGroup(userId, kind, [...new Set(ids)], groupId);
  refresh();
  return { ok: true, message: groupId ? "Linked." : "Unlinked." };
}

/** Search box on a group's page: any transaction not in a group of this kind yet. */
export async function findToAdd(kind: GroupKind, q: string) {
  const userId = await requireUserId();
  const text = String(q ?? "").trim().slice(0, 60);
  return text ? searchUnlinked(userId, kindOf(kind), text) : [];
}
