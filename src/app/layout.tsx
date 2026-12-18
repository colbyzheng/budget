import type { Metadata } from "next";
import { Hanken_Grotesk } from "next/font/google";
import { Suspense } from "react";
import { getEntryOptions } from "@/db/queries";
import { todayLocal } from "@/lib/dates";
import { getUserId } from "@/lib/session";
import { AddPanel } from "./add-panel";
import { Backdrop } from "./backdrop";
import { CommandPalette } from "./command-palette";
import { hideAmountsScript } from "./hide-amounts";
import { TopNav } from "./top-nav";
import "./globals.css";

// One family for everything (design research, Dec 15); it has tabular figures for money columns.
const hanken = Hanken_Grotesk({ variable: "--font-hanken", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Budget",
  description: "Personal finance tracker",
  appleWebApp: { capable: true, title: "Budget" }, // opens full screen from the iPhone home screen
};

/** The + panel and ⌘K search, only when signed in (never on /sign-in). */
async function SignedInAddPanel() {
  const userId = await getUserId();
  if (!userId) return null;
  const options = await getEntryOptions(userId);
  return (
    <>
      <AddPanel {...options} today={todayLocal()} />
      <CommandPalette accounts={options.accounts} categories={options.categories} />
    </>
  );
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${hanken.variable} h-full antialiased`}
      suppressHydrationWarning // the hide-amounts script may add a class before React loads
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: hideAmountsScript }} />
      </head>
      <body className="min-h-full flex flex-col">
        <Backdrop />
        <Suspense><TopNav /></Suspense>
        {children}
        {/* Session + DB reads stream in behind Suspense (Cache Components rule). */}
        <Suspense><SignedInAddPanel /></Suspense>
      </body>
    </html>
  );
}
