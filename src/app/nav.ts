// The app's pages, shared by the desktop top bar and the phone tab bar so the two never drift.
// The four you use every day are tabs; the rest sit under More (Dec 18). Icons are 20×20 paths for <Icon>.
export const MAIN = [
  { href: "/", name: "Home", icon: "M3.5 9L10 3.5 16.5 9v6.5a1 1 0 0 1-1 1H12.5v-4.5h-5v4.5H4.5a1 1 0 0 1-1-1z" },
  { href: "/transactions", name: "Transactions", icon: "M4 7h12l-3-3M16 13H4l3 3" },
  { href: "/balances", name: "Balances", icon: "M3.5 6.5v8a2 2 0 0 0 2 2h10a1 1 0 0 0 1-1v-7a1 1 0 0 0-1-1h-10a2 2 0 0 1-2-2 2 2 0 0 1 2-2H14M13 12h.5" },
  { href: "/events", name: "Events", icon: "M5 4.5h10A1.5 1.5 0 0 1 16.5 6v8.5A1.5 1.5 0 0 1 15 16H5a1.5 1.5 0 0 1-1.5-1.5V6A1.5 1.5 0 0 1 5 4.5zM3.5 8.5h13M7 2.5v3M13 2.5v3" },
];
export const MORE = [{ href: "/budgets", name: "Budgets" }, { href: "/chapters", name: "Chapters" }, { href: "/settle-up", name: "Settle up" },
  { href: "/subscriptions", name: "Subscriptions" }, { href: "/year", name: "Year in review" }, { href: "/transactions/import", name: "Import" },
  { href: "/transactions/rules", name: "Rules" }, { href: "/settings", name: "Settings" }];
// How a link moves on a phone (PhoneShell): deeper slides in, back slides out, a tab or sibling page cross-fades.
export const FORWARD = ["nav-forward"], BACK = ["nav-back"], TAB = ["tab"];
export const isHere = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`));
/** The main tab for this path. Import and Rules live under /transactions but belong to More, so they map to More. */
export const mainTab = (path: string) => (MORE.some((m) => isHere(path, m.href)) ? "more" : MAIN.find((p) => isHere(path, p.href))?.href);
