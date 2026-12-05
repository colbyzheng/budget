import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Suspense } from "react";
import { getEntryOptions } from "@/db/queries";
import { todayLocal } from "@/lib/dates";
import { getUserId } from "@/lib/session";
import { AddPanel } from "./add-panel";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Budget",
  description: "Personal finance tracker",
  appleWebApp: { capable: true, title: "Budget" }, // opens full screen from the iPhone home screen
};

/** The + panel, only when signed in (never on /sign-in). */
async function SignedInAddPanel() {
  const userId = await getUserId();
  if (!userId) return null;
  return <AddPanel {...await getEntryOptions(userId)} today={todayLocal()} />;
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {children}
        {/* Session + DB reads stream in behind Suspense (Cache Components rule). */}
        <Suspense><SignedInAddPanel /></Suspense>
      </body>
    </html>
  );
}
