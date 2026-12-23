import groceryPhoto from "@/assets/market/grocery.webp";
import meatPhoto from "@/assets/market/meat.webp";
import fishPhoto from "@/assets/market/fish.webp";
import bakeryPhoto from "@/assets/market/bakery.webp";
import fashionPhoto from "@/assets/market/fashion.webp";
import hardwarePhoto from "@/assets/market/hardware.webp";
import foodPhoto from "@/assets/market/food.webp";
import tuitionPhoto from "@/assets/market/tuition.webp";
import electronicsPhoto from "@/assets/market/electronics.webp";
import shoesPhoto from "@/assets/market/shoes.webp";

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
  {
    slug: "food",
    label: "Food",
    photo: foodPhoto,
    gradient: "from-orange-400 to-red-500",
    keywords: [
      "food",
      "restaurant",
      "meal",
      "biryani",
      "curry",
      "parotta",
      "shawarma",
      "kebab",
      "roll",
      "sandwich",
      "burger",
      "pizza",
      "noodles",
      "snack",
    ],
  },
  {
    slug: "tuition",
    label: "Tuition",
    photo: tuitionPhoto,
    gradient: "from-blue-400 to-indigo-500",
    keywords: ["tuition", "tutor", "class", "coaching", "school"],
  },
  {
    slug: "electronics",
    label: "Electronics",
    photo: electronicsPhoto,
    gradient: "from-slate-500 to-slate-700",
    keywords: ["electronics", "phone", "mobile", "laptop", "gadget"],
  },
  {
    slug: "shoes",
    label: "Shoes",
    photo: shoesPhoto,
    gradient: "from-amber-500 to-orange-600",
    keywords: ["shoes", "footwear", "sneaker", "sandal", "chappal"],
  },
];

export interface ServiceCategory {
  /** Matches a shopkeeper's `shop_category` value. */
  slug: string;
  label: string;
  /** Big bold poster headline, e.g. "Tuition available". */
  headline: string;
  gradient: string;
}

// Service providers (tuition, plumbing, ...) sign up through the same shop
// form as product shops, picking one of these as their shop_category. Any
// of their offers then get shown as a poster in the home page's service
// carousel instead of a plain offer card, since "₹500/hr" reads nothing
// like a price-per-kg grocery offer.
export const SERVICE_CATEGORIES: ServiceCategory[] = [
  { slug: "tuition", label: "Tuition", headline: "Tuition available", gradient: "from-blue-600 to-indigo-700" },
  { slug: "plumber", label: "Plumbing", headline: "Plumber available", gradient: "from-sky-600 to-blue-800" },
  {
    slug: "electrician",
    label: "Electrical work",
    headline: "Electrician available",
    gradient: "from-blue-700 to-slate-900",
  },
  { slug: "salon", label: "Salon", headline: "Salon available", gradient: "from-indigo-600 to-blue-800" },
];

export const SERVICE_SHOP_CATEGORY_SLUGS = SERVICE_CATEGORIES.map((c) => c.slug);

export function getServiceCategoryBySlug(slug: string): ServiceCategory | undefined {
  return SERVICE_CATEGORIES.find((c) => c.slug === slug);
}

export function guessCategory(itemName: string): MarketCategory {
  const term = itemName.toLowerCase();
  const match = MARKET_CATEGORIES.find((c) => c.keywords.some((k) => term.includes(k)));
  // Falling back to the first category (Grocery) for anything unrecognized
  // made unrelated items — a shawarma, a haircut — look grocery-themed for
  // no reason. Food is the safer generic bucket on a shop-offers app.
  return match ?? getCategoryBySlug("food") ?? MARKET_CATEGORIES[0];
}

export function getCategoryBySlug(slug: string): MarketCategory | undefined {
  return MARKET_CATEGORIES.find((c) => c.slug === slug);
}
