"use client";

import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

export function SignOutButton() {
  const router = useRouter();
  return (
    <button
      className="pressable rounded-full px-3 py-2 hover:bg-surface hover:text-ink"
      onClick={() => authClient.signOut().then(() => router.push("/sign-in"))}
    >
      Sign out
    </button>
  );
}
