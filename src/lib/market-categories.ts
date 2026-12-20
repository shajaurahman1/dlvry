import groceryPhoto from "@/assets/market/grocery.webp";
import meatPhoto from "@/assets/market/meat.webp";
import fishPhoto from "@/assets/market/fish.webp";
import bakeryPhoto from "@/assets/market/bakery.webp";
import fashionPhoto from "@/assets/market/fashion.webp";
import hardwarePhoto from "@/assets/market/hardware.webp";

export interface MarketCategory {
  slug: string;
  label: string;
  photo: string;
  gradient: string;
  keywords: string[];
}

export const MARKET_CATEGORIES: MarketCategory[] = [
  {
    slug: "grocery",
    label: "Grocery",
    photo: groceryPhoto,
    gradient: "from-emerald-400 to-emerald-600",
    keywords: ["grocery", "vegetable", "fruit"],
  },
  {
    slug: "meat",
    label: "Meat",
    photo: meatPhoto,
    gradient: "from-rose-400 to-red-600",
    keywords: ["meat", "beef", "chicken", "mutton", "pork", "egg"],
  },
  {
    slug: "fish",
    label: "Fish",
    photo: fishPhoto,
    gradient: "from-sky-400 to-blue-600",
    keywords: ["fish", "prawns", "seafood"],
  },
  {
    slug: "bakery",
    label: "Bakery",
    photo: bakeryPhoto,
    gradient: "from-amber-300 to-orange-500",
    keywords: ["bakery", "bread"],
  },
  {
    slug: "fashion",
    label: "Fashion",
    photo: fashionPhoto,
    gradient: "from-pink-400 to-rose-500",
    keywords: ["fashion", "shirt", "cloth"],
  },
  {
    slug: "hardware",
    label: "Hardware",
    photo: hardwarePhoto,
    gradient: "from-violet-400 to-indigo-600",
    keywords: ["hardware", "tool"],
  },
];

export function guessCategory(itemName: string): MarketCategory {
  const term = itemName.toLowerCase();
  return MARKET_CATEGORIES.find((c) => c.keywords.some((k) => term.includes(k))) ?? MARKET_CATEGORIES[0];
}

export function getCategoryBySlug(slug: string): MarketCategory | undefined {
  return MARKET_CATEGORIES.find((c) => c.slug === slug);
}
