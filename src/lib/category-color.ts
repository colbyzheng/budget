// Each category keeps one hue on every screen (tokens in globals.css). Categories added later fall back to grey.
const VARS: Record<string, string> = {
  food: "--cat-food",
  transport: "--cat-transport",
  "event/tickets": "--cat-event",
  purchases: "--cat-purchases",
  fun: "--cat-fun",
  subscriptions: "--cat-subscriptions",
  gifts: "--cat-gifts",
};

export const categoryColor = (name: string) => `var(${VARS[name.toLowerCase()] ?? "--cat-other"})`;

/** Fixed stacking order, so a category sits at the same height in every month's bar. */
export const categoryRank = (name: string) => {
  const i = Object.keys(VARS).indexOf(name.toLowerCase());
  return i < 0 ? 99 : i;
};

// Text on a category's colour: white on the dark hues, navy on the light ones (contrast on both).
const LIGHT_HUES = new Set(["transport", "event/tickets", "purchases", "fun"]);
export const categoryInk = (name: string) => (LIGHT_HUES.has(name.toLowerCase()) ? "#121826" : "#ffffff");
