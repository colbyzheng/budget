import type { Metadata, Viewport } from "next";
import { Hanken_Grotesk } from "next/font/google";
import { Suspense } from "react";
import { getEntryOptions } from "@/db/queries";
import { todayLocal } from "@/lib/dates";
import { getUserId } from "@/lib/session";
import { AddPanel } from "./add-panel";
import { Backdrop } from "./backdrop";
import { CommandPalette } from "./command-palette";
import { PhoneShell } from "./phone-shell";
import { hideAmountsScript } from "./hide-amounts";
import { RegisterServiceWorker } from "./sw-register";
import { TabBar } from "./tab-bar";
import { TopNav } from "./top-nav";
import "./globals.css";

// One family for everything (design research, Dec 15); it has tabular figures for money columns.
const hanken = Hanken_Grotesk({ variable: "--font-hanken", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Budget",
  description: "Personal finance tracker",
  // Opens full screen from the iPhone home screen. Status bar "default", not "black-translucent": translucent
  // always draws white clock/battery text, which vanishes on the light rice-paper canvas; default keeps dark
  // text in light mode and iOS switches it to light text in dark mode.
  appleWebApp: { capable: true, title: "Budget", statusBarStyle: "default" },
};

// Edge to edge on notched phones (the header and floating buttons pad with env(safe-area-inset-*)), and the
// browser/status bar tinted with the page canvas (--canvas in globals.css) in each scheme.
export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f4f0" },
    { media: "(prefers-color-scheme: dark)", color: "#121a2e" },
  ],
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
        <RegisterServiceWorker />
        <Backdrop />
        <Suspense><TopNav /></Suspense>
        <PhoneShell>{children}</PhoneShell>
        {/* TabBar must stay a direct child of body: --chrome-b relies on body:has(> .tab-bar). */}
        <Suspense><TabBar /></Suspense>
        {/* Session + DB reads stream in behind Suspense (Cache Components rule). */}
        <Suspense><SignedInAddPanel /></Suspense>
      </body>
    </html>
  );
}
