// Each category keeps one hue on every screen (tokens in globals.css). Categories added later fall back to grey.
const VARS: Record<string, string> = {
  food: "--cat-food",
  transport: "--cat-transport",
  tickets: "--cat-tickets",
  purchases: "--cat-purchases",
  fun: "--cat-fun",
  subscriptions: "--cat-subscriptions",
  gifts: "--cat-gifts",
  housing: "--cat-housing", // rent, deposit, renter's insurance (Amazon internship, Dec 17)
};

export const categoryColor = (name: string) => `var(${VARS[name.toLowerCase()] ?? "--cat-other"})`;

/** Fixed stacking order, so a category sits at the same height in every month's bar. */
export const categoryRank = (name: string) => {
  const i = Object.keys(VARS).indexOf(name.toLowerCase());
  return i < 0 ? 99 : i;
};

// Text on a category's colour: a per-theme token (globals.css --on-cat-*), since the dark-mode hues are lighter
// and white text on them fell under contrast (UI audit, Dec 17).
export const categoryInk = (name: string) => `var(--on${(VARS[name.toLowerCase()] ?? "--cat-other").slice(1)})`;
