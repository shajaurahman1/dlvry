import chickenPhoto from "@/assets/market/rates/chicken.webp";
import eggPhoto from "@/assets/market/rates/egg.webp";
import fishPhoto from "@/assets/market/rates/fish.webp";
import meatPhoto from "@/assets/market/rates/meat.webp";
import vegetablesPhoto from "@/assets/market/rates/vegetables.webp";
import fruitsPhoto from "@/assets/market/rates/fruits.webp";
import coconutPhoto from "@/assets/market/rates/coconut.webp";

// A small, always-on row of everyday commodities, continuously
// auto-scrolling (never user-dragged) right under the hero. Tapping one
// runs a search for it, same as tapping a suggested-search chip elsewhere
// on this page — this is a shortcut into the real nearby offers, not a
// place that shows a price itself (that would mean picking one shop's
// price to display as "the" rate, which isn't something we can promise).
const TRACKED: { label: string; keyword: string; gradient: string; photo: string }[] = [
  {
    label: "Chicken",
    keyword: "chicken",
    gradient: "from-red-500 to-rose-700",
    photo: chickenPhoto,
  },
  { label: "Eggs", keyword: "egg", gradient: "from-amber-400 to-orange-600", photo: eggPhoto },
  { label: "Fish", keyword: "fish", gradient: "from-sky-500 to-blue-700", photo: fishPhoto },
  { label: "Meat", keyword: "meat", gradient: "from-rose-500 to-red-700", photo: meatPhoto },
  {
    label: "Vegetables",
    keyword: "vegetable",
    gradient: "from-emerald-500 to-green-700",
    photo: vegetablesPhoto,
  },
  {
    label: "Fruits",
    keyword: "fruit",
    gradient: "from-orange-400 to-amber-600",
    photo: fruitsPhoto,
  },
  {
    label: "Coconut",
    keyword: "coconut",
    gradient: "from-amber-700 to-stone-800",
    photo: coconutPhoto,
  },
];

// Rendered twice back-to-back so the CSS animation can loop seamlessly
// from 0 to -50% and jump straight back to an identical frame.
const LOOP = [...TRACKED, ...TRACKED];

export function RateTicker({ onSelect }: { onSelect: (keyword: string) => void }) {
  return (
    <div className="overflow-hidden py-3">
      <div className="rate-ticker-track flex w-max gap-3 px-5">
        {LOOP.map((c, i) => (
          <button
            key={i}
            type="button"
            onClick={() => onSelect(c.keyword)}
            className={`market-tap relative flex h-16 w-36 shrink-0 items-center overflow-hidden rounded-2xl bg-gradient-to-br px-3 shadow-sm ${c.gradient}`}
          >
            <img
              src={c.photo}
              alt=""
              className="pointer-events-none absolute -right-3 -top-2 h-20 w-20 rounded-xl object-cover opacity-40 [-webkit-mask-image:linear-gradient(to_left,black,transparent)] [mask-image:linear-gradient(to_left,black,transparent)]"
            />
            <span className="relative z-10 text-sm font-bold text-white drop-shadow-sm">
              {c.label}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
