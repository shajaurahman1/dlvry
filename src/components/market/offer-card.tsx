import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Bell, ImageOff } from "lucide-react";
import { fmtCurrency } from "@/lib/orders";
import { getCategoryBySlug, getServiceCategoryBySlug } from "@/lib/market-categories";
import { VerifiedBadge } from "@/components/market/verified-badge";

export interface Offer {
  id: string;
  shop_id: string;
  item_name: string;
  category: string | null;
  /** Only present for a service shop's own offer (tuition, plumber, ...) — themes the placeholder when there's no photo. */
  shop_category?: string;
  photo_url: string | null;
  price: number;
  unit: string | null;
  duration: "day" | "week" | "month";
  distance_km: number | null;
  shop_name: string;
  currency: string | null;
  gst_verified_at?: string | null;
  promo_note?: string | null;
}

export const DURATION_LABEL: Record<Offer["duration"], string> = {
  day: "Day offer",
  week: "Week offer",
  month: "Month offer",
};

export function OfferCard({
  offer,
  index,
  following,
  onToggleFollow,
}: {
  offer: Offer;
  index: number;
  following: boolean;
  onToggleFollow: () => void;
}) {
  const [pop, setPop] = useState(false);
  // shop_category is only ever set for a service shop's own offer (see
  // nearbyServiceOffers) — when present it wins, since offer.category is
  // auto-detected from the item name and, for a service offer whose name
  // doesn't match any product keyword, silently defaults to "food" (a
  // *valid* product category), which would otherwise outrank the correct
  // themed color below.
  const gradient =
    (offer.shop_category ? getServiceCategoryBySlug(offer.shop_category)?.gradient : undefined) ??
    getCategoryBySlug(offer.category ?? "")?.gradient ??
    "from-slate-400 to-slate-600";
  // Same priority as the gradient above — a service shop's own type outranks
  // the auto-detected product category.
  const sectionLabel =
    (offer.shop_category ? getServiceCategoryBySlug(offer.shop_category)?.label : undefined) ??
    getCategoryBySlug(offer.category ?? "")?.label;

  return (
    <Link
      to="/market/offer/$id"
      params={{ id: offer.id }}
      className="market-card-enter card-soft market-tap block overflow-hidden"
      style={{ animationDelay: `${Math.min(index, 8) * 45}ms` }}
    >
      <div className="relative h-28 w-full overflow-hidden">
        {offer.photo_url ? (
          <>
            {/* Blurred, cropped copy fills the frame behind the real photo,
                which is shown whole (object-contain) so nothing gets cropped
                or stretched — same letterbox trick as a video thumbnail. */}
            <img
              src={offer.photo_url}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 h-full w-full scale-110 object-cover opacity-50 blur-md"
            />
            <img
              src={offer.photo_url}
              alt=""
              className="relative h-full w-full object-contain"
            />
          </>
        ) : (
          <div className={`grid h-full w-full place-items-center bg-gradient-to-br ${gradient}`}>
            <ImageOff className="h-6 w-6 text-white/70" />
          </div>
        )}
      </div>
      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="flex items-center gap-1 truncate text-sm font-bold">
              <span className="truncate">{offer.shop_name}</span>
              {offer.gst_verified_at && <VerifiedBadge className="h-3.5 w-3.5" />}
            </p>
            <p className="truncate text-sm text-muted-foreground">{offer.item_name}</p>
            {offer.promo_note && (
              <p className="truncate text-sm font-extrabold text-foreground">
                {offer.promo_note.split("\n")[0]}
              </p>
            )}
          </div>
          <button
            type="button"
            aria-label={following ? `Unfollow ${offer.shop_name}` : `Follow ${offer.shop_name}`}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setPop(true);
              onToggleFollow();
              setTimeout(() => setPop(false), 380);
            }}
            className={`market-tap inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${pop ? "market-bell-pop" : ""} ${
              following ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
            }`}
          >
            <Bell className="h-3 w-3" fill={following ? "currentColor" : "none"} />
            {following ? "Following" : "Follow"}
          </button>
        </div>
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <span className="text-sm font-bold text-primary">
            {fmtCurrency(offer.price, offer.currency)}
            {offer.unit ? `/${offer.unit}` : ""}
          </span>
          {offer.distance_km != null && (
            <span className="text-xs text-muted-foreground">
              · {offer.distance_km.toFixed(1)} km
            </span>
          )}
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {sectionLabel && (
            <span className="inline-block rounded-full bg-accent px-2.5 py-1 text-[10px] font-bold text-muted-foreground">
              {sectionLabel}
            </span>
          )}
          <span className="inline-block rounded-full bg-accent px-2.5 py-1 text-[10px] font-bold text-muted-foreground">
            {DURATION_LABEL[offer.duration]}
          </span>
        </div>
      </div>
    </Link>
  );
}
