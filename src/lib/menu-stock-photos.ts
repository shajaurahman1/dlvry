// A small, deliberately narrow set of generic food photos the menu scanner
// can attach to a recognized item when nothing else is available — never
// invented, just a plain stand-in for a handful of very common items until
// the shopkeeper swaps in a real photo. Anything that doesn't match one of
// these keywords is posted with no photo at all. Also shown as the
// "General" group in the stock-photo picker (see stock-photo-picker.tsx)
// for a shop with no cuisine chosen.
const STOCK_PHOTO_MATCHERS: { path: string; label: string; keywords: string[] }[] = [
  {
    path: "/menu-stock/chicken.webp",
    label: "Chicken",
    keywords: ["chicken", "drumstick", "wing", "tender", "nugget"],
  },
  { path: "/menu-stock/fries.webp", label: "Fries", keywords: ["fries", "fry"] },
  { path: "/menu-stock/burger.webp", label: "Burger", keywords: ["burger"] },
  { path: "/menu-stock/wrap.webp", label: "Wrap", keywords: ["wrap", "shawarma", "roll"] },
  { path: "/menu-stock/cola.webp", label: "Cola", keywords: ["cola", "coke", "pepsi"] },
  {
    path: "/menu-stock/soda.webp",
    label: "Soda",
    keywords: ["sprite", "lemon soda", "7up", "soda"],
  },
  {
    path: "/menu-stock/water.webp",
    label: "Water",
    keywords: ["water bottle", "mineral water"],
  },
  { path: "/menu-stock/onion-rings.webp", label: "Onion rings", keywords: ["onion ring"] },
  { path: "/menu-stock/coleslaw.webp", label: "Coleslaw", keywords: ["coleslaw", "slaw"] },
];

export const STOCK_PHOTO_PATHS = STOCK_PHOTO_MATCHERS.map((m) => m.path) as [string, ...string[]];
export const GENERIC_STOCK_PHOTOS = STOCK_PHOTO_MATCHERS.map((m) => ({
  path: m.path,
  label: m.label,
}));

export function matchStockPhoto(itemName: string): string | null {
  const lower = itemName.toLowerCase();
  for (const m of STOCK_PHOTO_MATCHERS) {
    if (m.keywords.some((k) => lower.includes(k))) return m.path;
  }
  return null;
}
