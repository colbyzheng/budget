"use client";

import { authClient } from "@/lib/auth-client";

export default function SignInPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-6">
      <h1 className="rounded-full bg-surface/85 px-5 py-2 text-2xl font-bold tracking-tight backdrop-blur">Budget</h1>
      <button
        className="pressable h-11 rounded-xl bg-ink px-5 font-semibold text-canvas shadow-lg"
        onClick={() => authClient.signIn.social({ provider: "google", callbackURL: "/" })}
      >
        Sign in with Google
      </button>
    </main>
  );
}
