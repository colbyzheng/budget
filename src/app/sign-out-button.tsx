"use client";

import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

/** Styled by the caller: a pill in the bar on desktop, a menu row under More on phones. */
export function SignOutButton({ className }: { className: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      className={className}
      onClick={() => authClient.signOut().then(() => router.push("/sign-in"))}
    >
      Sign out
    </button>
  );
}
