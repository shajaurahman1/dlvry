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
import {
  ShoppingBasket,
  Pill,
  UtensilsCrossed,
  Croissant,
  PenTool,
  Smartphone,
  GraduationCap,
  Wrench,
  Zap,
  Scissors,
  Droplet,
  MoreHorizontal,
  Sparkles,
  Trees,
  Hammer,
  PaintRoller,
  Cog,
  Shirt,
  ChefHat,
  Car,
  Shield,
  Baby,
  Dog,
  WashingMachine,
  HardHat,
  Flame,
  Dumbbell,
  Palette,
  Camera,
  Bug,
  type LucideIcon,
} from "lucide-react";
import tuitionServicePhoto from "@/assets/market/services/tuition.webp";
import plumberPhoto from "@/assets/market/services/plumber.webp";
import electricianPhoto from "@/assets/market/services/electrician.webp";
import salonPhoto from "@/assets/market/services/salon.webp";
import bloodDonationPhoto from "@/assets/market/services/blood-donation.webp";
import cleaningPhoto from "@/assets/market/services/cleaning.webp";
import gardeningPhoto from "@/assets/market/services/gardening.webp";
import carpenterPhoto from "@/assets/market/services/carpenter.webp";
import painterPhoto from "@/assets/market/services/painter.webp";
import mechanicPhoto from "@/assets/market/services/mechanic.webp";
import tailorPhoto from "@/assets/market/services/tailor.webp";
import cateringPhoto from "@/assets/market/services/catering.webp";
import driverPhoto from "@/assets/market/services/driver.webp";
import securityPhoto from "@/assets/market/services/security.webp";
import babysittingPhoto from "@/assets/market/services/babysitting.webp";
import petGroomingPhoto from "@/assets/market/services/pet-grooming.webp";
import laundryPhoto from "@/assets/market/services/laundry.webp";
import masonPhoto from "@/assets/market/services/mason.webp";
import welderPhoto from "@/assets/market/services/welder.webp";
import fitnessTrainerPhoto from "@/assets/market/services/fitness-trainer.webp";
import makeupArtistPhoto from "@/assets/market/services/makeup-artist.webp";
import photographerPhoto from "@/assets/market/services/photographer.webp";
import pestControlPhoto from "@/assets/market/services/pest-control.webp";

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
      // Cooking-style words — these mark a prepared dish rather than a raw
      // ingredient, so "chicken 65" or "beef fry" route here instead of
      // Meat/Fish/Grocery even though they also contain a raw-ingredient word.
      "fry",
      "fried",
      "roast",
      "masala",
      "gravy",
      "tikka",
      "cutlet",
      "stew",
      "thoran",
      "varutharacha",
      "ularthiyathu",
      "65",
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
  /** Faded corner photo used by the home page's service-directory cards. */
  photo: string;
}

// Service providers (tuition, plumbing, ...) sign up through the same shop
// form as product shops, picking one of these as their shop_category. Any
// of their offers then get shown as a poster in the home page's service
// carousel instead of a plain offer card, since "₹500/hr" reads nothing
// like a price-per-kg grocery offer.
export const SERVICE_CATEGORIES: ServiceCategory[] = [
  {
    slug: "tuition",
    label: "Tuition",
    headline: "Tuition available",
    gradient: "from-blue-600 to-indigo-700",
    photo: tuitionServicePhoto,
  },
  {
    slug: "plumber",
    label: "Plumbing",
    headline: "Plumber available",
    gradient: "from-sky-500 to-blue-700",
    photo: plumberPhoto,
  },
  {
    slug: "electrician",
    label: "Electrical work",
    headline: "Electrician available",
    gradient: "from-amber-600 to-orange-700",
    photo: electricianPhoto,
  },
  {
    slug: "salon",
    label: "Salon",
    headline: "Salon available",
    gradient: "from-fuchsia-500 to-purple-700",
    photo: salonPhoto,
  },
  {
    slug: "blood-donation",
    label: "Blood donation",
    headline: "Blood donors available",
    gradient: "from-red-600 to-rose-800",
    photo: bloodDonationPhoto,
  },
  {
    slug: "cleaning",
    label: "Cleaning",
    headline: "Cleaner available",
    gradient: "from-cyan-500 to-teal-700",
    photo: cleaningPhoto,
  },
  {
    slug: "gardening",
    label: "Gardening",
    headline: "Gardener available",
    gradient: "from-lime-500 to-green-700",
    photo: gardeningPhoto,
  },
  {
    slug: "carpenter",
    label: "Carpentry",
    headline: "Carpenter available",
    gradient: "from-orange-600 to-amber-800",
    photo: carpenterPhoto,
  },
  {
    slug: "painter",
    label: "Painting",
    headline: "Painter available",
    gradient: "from-violet-500 to-purple-700",
    photo: painterPhoto,
  },
  {
    slug: "mechanic",
    label: "Mechanic",
    headline: "Mechanic available",
    gradient: "from-slate-600 to-zinc-800",
    photo: mechanicPhoto,
  },
  {
    slug: "tailor",
    label: "Tailoring",
    headline: "Tailor available",
    gradient: "from-purple-600 to-violet-800",
    photo: tailorPhoto,
  },
  {
    slug: "catering",
    label: "Catering",
    headline: "Cook available",
    gradient: "from-orange-500 to-red-600",
    photo: cateringPhoto,
  },
  {
    slug: "driver",
    label: "Driver",
    headline: "Driver available",
    gradient: "from-blue-600 to-cyan-800",
    photo: driverPhoto,
  },
  {
    slug: "security",
    label: "Security",
    headline: "Security available",
    gradient: "from-slate-700 to-blue-900",
    photo: securityPhoto,
  },
  {
    slug: "babysitting",
    label: "Babysitting",
    headline: "Babysitter available",
    gradient: "from-pink-400 to-rose-600",
    photo: babysittingPhoto,
  },
  {
    slug: "pet-grooming",
    label: "Pet grooming",
    headline: "Pet groomer available",
    gradient: "from-teal-500 to-cyan-700",
    photo: petGroomingPhoto,
  },
  {
    slug: "laundry",
    label: "Laundry",
    headline: "Laundry service available",
    gradient: "from-sky-600 to-indigo-800",
    photo: laundryPhoto,
  },
  {
    slug: "mason",
    label: "Masonry",
    headline: "Mason available",
    gradient: "from-stone-500 to-amber-700",
    photo: masonPhoto,
  },
  {
    slug: "welder",
    label: "Welding",
    headline: "Welder available",
    gradient: "from-red-500 to-orange-700",
    photo: welderPhoto,
  },
  {
    slug: "fitness-trainer",
    label: "Fitness training",
    headline: "Fitness trainer available",
    gradient: "from-emerald-500 to-teal-700",
    photo: fitnessTrainerPhoto,
  },
  {
    slug: "makeup-artist",
    label: "Makeup artist",
    headline: "Makeup artist available",
    gradient: "from-fuchsia-600 to-pink-700",
    photo: makeupArtistPhoto,
  },
  {
    slug: "photographer",
    label: "Photography",
    headline: "Photographer available",
    gradient: "from-indigo-600 to-slate-800",
    photo: photographerPhoto,
  },
  {
    slug: "pest-control",
    label: "Pest control",
    headline: "Pest control available",
    gradient: "from-lime-600 to-emerald-800",
    photo: pestControlPhoto,
  },
];

export const SERVICE_SHOP_CATEGORY_SLUGS = SERVICE_CATEGORIES.map((c) => c.slug);

// Shared by the shop signup form and shop settings page so the list of
// pickable shop categories can't drift out of sync between the two.
export interface ShopCategoryOption {
  value: string;
  label: string;
  icon: LucideIcon;
  /** What to call the "name" field for this business type, e.g. "Tuition name" instead of "Shop name". */
  nameLabel: string;
}

export const SHOP_CATEGORY_OPTIONS: ShopCategoryOption[] = [
  { value: "grocery", label: "Grocery", icon: ShoppingBasket, nameLabel: "Shop name" },
  { value: "pharmacy", label: "Pharmacy", icon: Pill, nameLabel: "Pharmacy name" },
  { value: "restaurant", label: "Restaurant", icon: UtensilsCrossed, nameLabel: "Restaurant name" },
  { value: "bakery", label: "Bakery", icon: Croissant, nameLabel: "Bakery name" },
  { value: "stationery", label: "Stationery", icon: PenTool, nameLabel: "Shop name" },
  { value: "electronics", label: "Electronics", icon: Smartphone, nameLabel: "Shop name" },
  { value: "tuition", label: "Tuition", icon: GraduationCap, nameLabel: "Tuition name" },
  { value: "plumber", label: "Plumber", icon: Wrench, nameLabel: "Business name" },
  { value: "electrician", label: "Electrician", icon: Zap, nameLabel: "Business name" },
  { value: "salon", label: "Salon", icon: Scissors, nameLabel: "Salon name" },
  { value: "blood-donation", label: "Blood donation", icon: Droplet, nameLabel: "Center name" },
  { value: "cleaning", label: "Cleaning", icon: Sparkles, nameLabel: "Business name" },
  { value: "gardening", label: "Gardening", icon: Trees, nameLabel: "Business name" },
  { value: "carpenter", label: "Carpenter", icon: Hammer, nameLabel: "Business name" },
  { value: "painter", label: "Painter", icon: PaintRoller, nameLabel: "Business name" },
  { value: "mechanic", label: "Mechanic", icon: Cog, nameLabel: "Business name" },
  { value: "tailor", label: "Tailor", icon: Shirt, nameLabel: "Business name" },
  { value: "catering", label: "Catering / cook", icon: ChefHat, nameLabel: "Business name" },
  { value: "driver", label: "Driver", icon: Car, nameLabel: "Business name" },
  { value: "security", label: "Security", icon: Shield, nameLabel: "Business name" },
  { value: "babysitting", label: "Babysitting", icon: Baby, nameLabel: "Business name" },
  { value: "pet-grooming", label: "Pet grooming", icon: Dog, nameLabel: "Business name" },
  { value: "laundry", label: "Laundry", icon: WashingMachine, nameLabel: "Business name" },
  { value: "mason", label: "Mason", icon: HardHat, nameLabel: "Business name" },
  { value: "welder", label: "Welder", icon: Flame, nameLabel: "Business name" },
  {
    value: "fitness-trainer",
    label: "Fitness trainer",
    icon: Dumbbell,
    nameLabel: "Business name",
  },
  { value: "makeup-artist", label: "Makeup artist", icon: Palette, nameLabel: "Business name" },
  { value: "photographer", label: "Photographer", icon: Camera, nameLabel: "Business name" },
  { value: "pest-control", label: "Pest control", icon: Bug, nameLabel: "Business name" },
  { value: "other", label: "Other", icon: MoreHorizontal, nameLabel: "Business name" },
];

/** Looks up the right "name" field label for a business type, falling back for a free-typed custom type. */
export function nameLabelForCategory(categoryValue: string): string {
  return SHOP_CATEGORY_OPTIONS.find((o) => o.value === categoryValue)?.nameLabel ?? "Business name";
}

export function getShopCategoryOption(categoryValue: string): ShopCategoryOption | undefined {
  return SHOP_CATEGORY_OPTIONS.find((o) => o.value === categoryValue);
}

export function getServiceCategoryBySlug(slug: string): ServiceCategory | undefined {
  return SERVICE_CATEGORIES.find((c) => c.slug === slug);
}

export function getCategoryBySlug(slug: string): MarketCategory | undefined {
  return MARKET_CATEGORIES.find((c) => c.slug === slug);
}

// ---- Recognition + autocorrect ----
// A shopkeeper typing their own item name is the only input here — no
// category dropdown, no fixed item list — so two things can go wrong:
// a common misspelling ("shawerma") reads as a different word entirely,
// and a correctly-spelled-but-unlisted word (a dish we've never seen)
// has nothing to match against. WORD_CORRECTIONS fixes the first by
// rewriting known misspellings to their standard spelling before anything
// else runs; fuzzyCategoryMatch fixes the second with small-edit-distance
// matching against each category's own keyword list, so close variants we
// didn't anticipate still land in the right section instead of the
// catch-all Food bucket.
const WORD_CORRECTIONS: Record<string, string> = {
  shawerma: "shawarma",
  shawrma: "shawarma",
  shourma: "shawarma",
  shoarma: "shawarma",
  sharwama: "shawarma",
  shawarama: "shawarma",
  briyani: "biryani",
  biriyani: "biryani",
  biriani: "biryani",
  buriyani: "biryani",
  beriyani: "biryani",
  porotta: "parotta",
  parota: "parotta",
  porota: "parotta",
  kabab: "kebab",
  kebabs: "kebab",
  burgar: "burger",
  pizzaa: "pizza",
  piza: "pizza",
  sandwhich: "sandwich",
  sandwitch: "sandwich",
  nudles: "noodles",
  noodels: "noodles",
  vegtable: "vegetable",
  vegtables: "vegetables",
  tution: "tuition",
  tuiton: "tuition",
  electrician: "electrician",
  electritian: "electrician",
  elctrician: "electrician",
  plummer: "plumber",
  plumer: "plumber",
};

function titleCaseLike(original: string, corrected: string): string {
  if (!original) return corrected;
  const firstIsUpper =
    original[0] === original[0].toUpperCase() && original[0] !== original[0].toLowerCase();
  return firstIsUpper ? corrected[0].toUpperCase() + corrected.slice(1) : corrected;
}

/** Rewrites known misspellings to their standard spelling, word by word, keeping the rest of the text (spacing, casing of other words) untouched. */
export function autocorrectItemName(rawName: string): string {
  return rawName.replace(/[A-Za-z]+/g, (word) => {
    const fix = WORD_CORRECTIONS[word.toLowerCase()];
    return fix ? titleCaseLike(word, fix) : word;
  });
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const row = [i];
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      row[j] = Math.min(row[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    prev = row;
  }
  return prev[n];
}

/**
 * Catches close variants of a keyword that WORD_CORRECTIONS doesn't know
 * about by name — a short edit distance scaled to word length. Both the
 * input word and the keyword must be at least 6 letters before they're
 * compared at all: short common words ("pork", "egg", "work", "fork") sit
 * only 1 edit apart from each other, so fuzzy-matching them produces
 * nonsense hits (a plumber's "work" nearly matching "pork"). Long, specific
 * words ("chicken", "electrician", "vegetable") don't have that problem.
 */
function fuzzyCategoryMatch(term: string): MarketCategory | undefined {
  const words = term.split(/\s+/).filter((w) => w.length >= 6);
  let best: { category: MarketCategory; dist: number } | undefined;
  for (const category of categoriesInMatchOrder()) {
    for (const keyword of category.keywords) {
      if (keyword.length < 6) continue;
      const threshold = keyword.length <= 7 ? 1 : 2;
      for (const word of words) {
        const dist = levenshtein(word, keyword);
        if (dist <= threshold && (!best || dist < best.dist)) best = { category, dist };
      }
    }
  }
  return best?.category;
}

// Checked in this order, not MARKET_CATEGORIES' own (display) order. A dish
// name is a much stronger signal of what's actually being sold than a bare
// ingredient word — "Chicken biryani" must land in Food, not Meat, even
// though "chicken" is also a Meat keyword. Grocery/meat/fish/bakery's own
// ingredient-style keywords go last so a prepared dish never loses to them.
const CATEGORY_MATCH_PRIORITY = [
  "food",
  "tuition",
  "fashion",
  "hardware",
  "electronics",
  "shoes",
  "bakery",
  "grocery",
  "meat",
  "fish",
];

function categoriesInMatchOrder(): MarketCategory[] {
  const bySlug = new Map(MARKET_CATEGORIES.map((c) => [c.slug, c] as const));
  const ordered = CATEGORY_MATCH_PRIORITY.map((slug) => bySlug.get(slug)).filter(
    (c): c is MarketCategory => !!c,
  );
  const remaining = MARKET_CATEGORIES.filter((c) => !CATEGORY_MATCH_PRIORITY.includes(c.slug));
  return [...ordered, ...remaining];
}

export interface RecognizedItem {
  /** The item name to store and display, with known misspellings fixed. */
  correctedName: string;
  category: MarketCategory;
}

/** Autocorrects the item name and works out which Market section it belongs in — exact keyword match first, then a typo-tolerant fallback, then the generic Food bucket. */
export function recognizeItem(rawName: string): RecognizedItem {
  const correctedName = autocorrectItemName(rawName);
  const term = correctedName.toLowerCase();
  const exact = categoriesInMatchOrder().find((c) => c.keywords.some((k) => term.includes(k)));
  const category =
    exact ?? fuzzyCategoryMatch(term) ?? getCategoryBySlug("food") ?? MARKET_CATEGORIES[0];
  return { correctedName, category };
}
