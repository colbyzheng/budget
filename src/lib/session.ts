import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth";

/** The signed-in user's id, or null when signed out. */
export async function getUserId(): Promise<string | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user.id ?? null;
}

/** The signed-in user's id. Every query and action scopes by this. */
export async function requireUserId(): Promise<string> {
  return (await getUserId()) ?? redirect("/sign-in");
}
