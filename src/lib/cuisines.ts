// A food shop's own declared cuisine — purely cosmetic (never gates
// anything), used only to narrow the stock-photo picker in offers.tsx and
// combo.tsx down to a small, relevant set instead of one giant gallery of
// unrelated dishes. See stock-photos.ts for the actual photo library this
// keys into.
export interface Cuisine {
  slug: string;
  label: string;
}

export const CUISINES: Cuisine[] = [
  { slug: "fast-food", label: "Fast food & fried chicken" },
  { slug: "south-indian", label: "South Indian" },
  { slug: "kerala-nonveg", label: "Kerala / Malabar non-veg" },
  { slug: "north-indian", label: "North Indian & Mughlai" },
  { slug: "chinese", label: "Chinese" },
  { slug: "bakery-snacks", label: "Bakery & snacks" },
  { slug: "arabic-gulf", label: "Arabic & Gulf" },
  { slug: "middle-eastern", label: "Middle Eastern / Lebanese" },
  { slug: "general", label: "General / other" },
];

export const CUISINE_SLUGS = CUISINES.map((c) => c.slug) as [string, ...string[]];
export type CuisineSlug = (typeof CUISINE_SLUGS)[number];

export function getCuisineBySlug(slug: string): Cuisine | undefined {
  return CUISINES.find((c) => c.slug === slug);
}
