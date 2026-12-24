// A small, deliberately narrow set of generic food photos the menu scanner
// can attach to a recognized item when nothing else is available — never
// invented, just a plain stand-in for a handful of very common items until
// the shopkeeper swaps in a real photo. Anything that doesn't match one of
// these keywords is posted with no photo at all.
const STOCK_PHOTO_MATCHERS: { path: string; keywords: string[] }[] = [
  {
    path: "/menu-stock/chicken.webp",
    keywords: ["chicken", "drumstick", "wing", "tender", "nugget"],
  },
  { path: "/menu-stock/fries.webp", keywords: ["fries", "fry"] },
  { path: "/menu-stock/burger.webp", keywords: ["burger"] },
  { path: "/menu-stock/wrap.webp", keywords: ["wrap", "shawarma", "roll"] },
  { path: "/menu-stock/cola.webp", keywords: ["cola", "coke", "pepsi"] },
  { path: "/menu-stock/soda.webp", keywords: ["sprite", "lemon soda", "7up", "soda"] },
  { path: "/menu-stock/water.webp", keywords: ["water bottle", "mineral water"] },
  { path: "/menu-stock/onion-rings.webp", keywords: ["onion ring"] },
  { path: "/menu-stock/coleslaw.webp", keywords: ["coleslaw", "slaw"] },
];

export const STOCK_PHOTO_PATHS = STOCK_PHOTO_MATCHERS.map((m) => m.path) as [string, ...string[]];

export function matchStockPhoto(itemName: string): string | null {
  const lower = itemName.toLowerCase();
  for (const m of STOCK_PHOTO_MATCHERS) {
    if (m.keywords.some((k) => lower.includes(k))) return m.path;
  }
  return null;
}
