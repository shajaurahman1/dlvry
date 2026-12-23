import useEmblaCarousel from "embla-carousel-react";
import { Input } from "@/components/ui/input";
import { SHOP_CATEGORY_OPTIONS } from "@/lib/market-categories";

/**
 * "What kind of business are you?" — a tappable wheel of common business
 * types instead of a plain dropdown, with a free-text fallback for anything
 * not in the list. The chosen value becomes the shop's `shop_category`,
 * which in turn decides which dashboard "environment" the shop gets (see
 * shop/index.tsx) — so this choice matters more than a cosmetic picker would.
 *
 * Built on Embla (same engine as the story wheel and the service poster
 * carousel) rather than plain overflow-scroll, so dragging it has real
 * momentum and tapping a tile glides it into view instead of just jumping.
 */
export function BusinessTypeWheel({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const matched = SHOP_CATEGORY_OPTIONS.find((o) => o.value === value && o.value !== "other");
  const showCustom = !matched;
  const [wheelRef, api] = useEmblaCarousel({
    dragFree: true,
    align: "start",
    containScroll: "trimSnaps",
  });

  const pick = (index: number, opt: (typeof SHOP_CATEGORY_OPTIONS)[number]) => {
    onChange(opt.value === "other" ? "" : opt.value);
    api?.scrollTo(index);
  };

  return (
    <div>
      <div className="biztype-wheel" ref={wheelRef} role="region" aria-label="Business type">
        <div className="biztype-track">
          {SHOP_CATEGORY_OPTIONS.map((opt, index) => {
            const selected = opt.value === "other" ? showCustom : opt.value === value;
            const Icon = opt.icon;
            return (
              <div key={opt.value} className="biztype-slide">
                <button
                  type="button"
                  onClick={() => pick(index, opt)}
                  className={`market-tap flex w-full flex-col items-center gap-1.5 rounded-2xl border p-3 text-center transition-colors ${
                    selected
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-card text-muted-foreground"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  <span className="text-[11px] font-semibold leading-tight">{opt.label}</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
      {showCustom && (
        <Input
          autoFocus
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Type your business, e.g. Catering, Photography…"
          maxLength={40}
          className="mt-3"
        />
      )}
    </div>
  );
}
