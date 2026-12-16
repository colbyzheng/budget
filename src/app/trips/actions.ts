"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getTrip, insertTrip, removeTrip, setTrip } from "@/db/trips";
import { requireUserId } from "@/lib/session";

export type TripState = { ok: boolean; message: string } | null;
const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
const refresh = () => revalidatePath("/", "layout"); // trips show on Home, Transactions and the Add panel

/** New trip from the form: a name and dates in order. Opens it so you can link what you spent. */
export async function createTrip(_prev: TripState, data: FormData): Promise<TripState> {
  const userId = await requireUserId();
  const name = String(data.get("name") ?? "").trim().slice(0, 80);
  const startDate = String(data.get("startDate") ?? ""), endDate = String(data.get("endDate") ?? "");
  if (!name) return { ok: false, message: "Give the trip a name, like Tokyo." };
  if (!isDate(startDate) || !isDate(endDate)) return { ok: false, message: "Pick both dates." };
  if (endDate < startDate) return { ok: false, message: "The trip has to end on or after it starts." };
  const id = await insertTrip(userId, { name, startDate, endDate });
  refresh();
  redirect(`/trips/${id}`);
}

export async function deleteTrip(id: string) {
  const userId = await requireUserId();
  await removeTrip(userId, String(id));
  refresh();
  redirect("/trips");
}

/** Link these transactions to a trip, or unlink them (tripId null). */
export async function linkToTrip(ids: string[], tripId: string | null): Promise<TripState> {
  const userId = await requireUserId();
  if (!Array.isArray(ids) || !ids.length || ids.length > 500 || !ids.every((x) => typeof x === "string"))
    return { ok: false, message: "Pick between 1 and 500 transactions." };
  if (tripId && !(await getTrip(userId, tripId))) return { ok: false, message: "Trip not found." };
  await setTrip(userId, [...new Set(ids)], tripId);
  refresh();
  return { ok: true, message: tripId ? "Linked." : "Unlinked." };
}
