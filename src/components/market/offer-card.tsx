import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Bell } from "lucide-react";
import { fmtCurrency } from "@/lib/orders";
import { guessCategory } from "@/lib/market-categories";

export interface Offer {
  id: string;
  shop_id: string;
  item_name: string;
  price: number;
  unit: string | null;
  duration: "day" | "week" | "month";
  distance_km: number | null;
  shop_name: string;
  currency: string | null;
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
  const { photo } = guessCategory(offer.item_name);

  return (
    <Link
      to="/market/offer/$id"
      params={{ id: offer.id }}
      className="market-card-enter card-soft market-tap block overflow-hidden"
      style={{ animationDelay: `${Math.min(index, 8) * 45}ms` }}
    >
      <div className="h-28 w-full overflow-hidden">
        <img src={photo} alt="" className="h-full w-full object-cover" />
      </div>
      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-bold">{offer.shop_name}</p>
            <p className="truncate text-sm text-muted-foreground">{offer.item_name}</p>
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
            className={`market-tap grid h-8 w-8 shrink-0 place-items-center rounded-full ${pop ? "market-bell-pop" : ""} ${
              following ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
            }`}
          >
            <Bell className="h-3.5 w-3.5" fill={following ? "currentColor" : "none"} />
          </button>
        </div>
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <span className="text-sm font-bold text-primary">
            {fmtCurrency(offer.price, offer.currency)}
            {offer.unit ? `/${offer.unit}` : ""}
          </span>
          {offer.distance_km != null && (
            <span className="text-xs text-muted-foreground">· {offer.distance_km.toFixed(1)} km</span>
          )}
        </div>
        <span className="mt-2 inline-block rounded-full bg-accent px-2.5 py-1 text-[10px] font-bold text-muted-foreground">
          {DURATION_LABEL[offer.duration]}
        </span>
      </div>
    </Link>
  );
}
