import { fmtCurrency } from "@/lib/orders";
import type { Offer } from "@/components/market/offer-card";
import chickenPhoto from "@/assets/market/chicken.webp";
import eggPhoto from "@/assets/market/egg.webp";
import fishPhoto from "@/assets/market/fish.webp";
import groceryPhoto from "@/assets/market/grocery.webp";

// A small set of everyday commodities whose price genuinely changes day to
// day — shown as a continuously auto-scrolling ticker, never user-dragged,
// right under the hero. Each card shows the cheapest nearby live offer that
// matches its keywords; a commodity with nothing nearby right now is left
// out entirely rather than showing a made-up rate. `photo` is optional —
// a commodity without one yet still gets a card, just plain-gradient.
const TRACKED_RATES: { label: string; keywords: string[]; gradient: string; photo?: string }[] = [
  {
    label: "Chicken",
    keywords: ["chicken"],
    gradient: "from-red-500 to-rose-700",
    photo: chickenPhoto,
  },
  {
    label: "Egg",
    keywords: ["egg"],
    gradient: "from-amber-400 to-orange-600",
    photo: eggPhoto,
  },
  {
    label: "Fish",
    keywords: ["fish", "prawns", "seafood"],
    gradient: "from-sky-500 to-blue-700",
    photo: fishPhoto,
  },
  {
    label: "Vegetables",
    keywords: ["vegetable", "fruit"],
    gradient: "from-emerald-500 to-green-700",
    photo: groceryPhoto,
  },
];

interface RateCard {
  label: string;
  gradient: string;
  photo?: string;
  price: number;
  unit: string | null;
  currency: string | null;
}

function cheapestMatch(offers: Offer[], keywords: string[]): Offer | undefined {
  let best: Offer | undefined;
  for (const o of offers) {
    const name = o.item_name.toLowerCase();
    if (!keywords.some((k) => name.includes(k))) continue;
    if (!best || o.price < best.price) best = o;
  }
  return best;
}

export function RateTicker({ offers }: { offers: Offer[] }) {
  const cards: RateCard[] = TRACKED_RATES.map((t): RateCard | null => {
    const match = cheapestMatch(offers, t.keywords);
    if (!match) return null;
    return {
      label: t.label,
      gradient: t.gradient,
      photo: t.photo,
      price: match.price,
      unit: match.unit,
      currency: match.currency,
    };
  }).filter((c): c is RateCard => !!c);

  if (cards.length === 0) return null;

  // Rendered twice back-to-back so the CSS animation can loop seamlessly
  // from 0 to -50% and jump straight back to an identical frame.
  const loop = [...cards, ...cards];

  return (
    <div className="overflow-hidden bg-navy/95 py-3">
      <div className="rate-ticker-track flex w-max gap-3 px-5">
        {loop.map((c, i) => (
          <div
            key={i}
            className={`relative flex h-16 w-40 shrink-0 items-center overflow-hidden rounded-2xl bg-gradient-to-br px-3 shadow-sm ${c.gradient}`}
          >
            {c.photo && (
              <img
                src={c.photo}
                alt=""
                className="pointer-events-none absolute -right-3 -top-2 h-20 w-20 rounded-xl object-cover opacity-30 [-webkit-mask-image:linear-gradient(to_left,black,transparent)] [mask-image:linear-gradient(to_left,black,transparent)]"
              />
            )}
            <div className="relative z-10">
              <p className="text-[10px] font-bold uppercase tracking-wide text-white/75">
                Today's {c.label.toLowerCase()}
              </p>
              <p className="font-display text-base text-white">
                {fmtCurrency(c.price, c.currency)}
                {c.unit && <span className="text-xs font-semibold text-white/75">/{c.unit}</span>}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
