import { useEffect, useMemo } from "react";
import useEmblaCarousel from "embla-carousel-react";
import AutoScroll from "embla-carousel-auto-scroll";
import chickenPhoto from "@/assets/market/rates/chicken.webp";
import eggPhoto from "@/assets/market/rates/egg.webp";
import fishPhoto from "@/assets/market/rates/fish.webp";
import meatPhoto from "@/assets/market/rates/meat.webp";
import vegetablesPhoto from "@/assets/market/rates/vegetables.webp";
import fruitsPhoto from "@/assets/market/rates/fruits.webp";
import coconutPhoto from "@/assets/market/rates/coconut.webp";

// A small, always-on row of everyday commodities right under the hero.
// Tapping one runs a search for it, same as tapping a suggested-search chip
// elsewhere on this page — a shortcut into the real nearby offers, not a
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

export function RateTicker({ onSelect }: { onSelect: (keyword: string) => void }) {
  // Same engine as the story wheel: keeps drifting on its own, but a finger
  // on it takes over immediately with real momentum, and lets go to resume
  // drifting rather than staying stuck wherever the drag ended.
  const autoScroll = useMemo(
    () => AutoScroll({ speed: 0.6, startDelay: 500, stopOnInteraction: false }),
    [],
  );
  const [wheelRef, api] = useEmblaCarousel({ loop: true, dragFree: true, align: "start" }, [
    autoScroll,
  ]);

  useEffect(() => {
    if (!api) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotion = () => {
      if (reduced.matches || document.hidden) autoScroll.stop();
      else autoScroll.play();
    };
    syncMotion();
    reduced.addEventListener("change", syncMotion);
    document.addEventListener("visibilitychange", syncMotion);
    return () => {
      reduced.removeEventListener("change", syncMotion);
      document.removeEventListener("visibilitychange", syncMotion);
    };
  }, [api, autoScroll]);

  return (
    <div className="rate-wheel" ref={wheelRef} role="region" aria-label="Today's categories">
      <div className="rate-track">
        {TRACKED.map((c) => (
          <div key={c.label} className="rate-slide">
            <button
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
          </div>
        ))}
      </div>
    </div>
  );
}
