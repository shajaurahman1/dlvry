import { Input } from "@/components/ui/input";
import { SHOP_CATEGORY_OPTIONS } from "@/lib/market-categories";

/**
 * "What kind of business are you?" — a tappable wheel of common business
 * types instead of a plain dropdown, with a free-text fallback for anything
 * not in the list. The chosen value becomes the shop's `shop_category`,
 * which in turn decides which dashboard "environment" the shop gets (see
 * shop/index.tsx) — so this choice matters more than a cosmetic picker would.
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

  return (
    <div>
      <div className="hscroll -mx-1 px-1 pb-1">
        {SHOP_CATEGORY_OPTIONS.map((opt) => {
          const selected = opt.value === "other" ? showCustom : opt.value === value;
          const Icon = opt.icon;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange(opt.value === "other" ? "" : opt.value)}
              className={`market-tap flex w-20 shrink-0 flex-col items-center gap-1.5 rounded-2xl border p-3 text-center transition ${
                selected
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border bg-card text-muted-foreground"
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="text-[11px] font-semibold leading-tight">{opt.label}</span>
            </button>
          );
        })}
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
