import { pageHead } from "@/lib/metadata";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { DlvryLogo } from "@/components/brand/logo";
import { useAuth } from "@/lib/auth";
import { useLiveLocation } from "@/lib/geo";
import {
  nearbyOffers,
  searchOffers,
  followShop,
  unfollowShop,
  listFollowedShopIds,
} from "@/lib/offers.functions";
import { fmtCurrency } from "@/lib/orders";
import { errorMessage } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import {
  Search,
  Bell,
  ArrowLeftRight,
  ShoppingBasket,
  Fish,
  Croissant,
  Shirt,
  Wrench,
  MapPin,
} from "lucide-react";

export const Route = createFileRoute("/market")({
  head: () =>
    pageHead(
      "Moveby Market",
      "Local shop offers near you in Kerala — browse what's on offer within 3 km, or search further out.",
      "/market",
    ),
  component: MarketPage,
});

interface Offer {
  id: string;
  shop_id: string;
  item_name: string;
  price: number;
  unit: string | null;
  duration: "day" | "week" | "month";
  distance_km: number;
  shop_name: string;
  currency: string | null;
}

const DURATION_LABEL: Record<Offer["duration"], string> = {
  day: "Day offer",
  week: "Week offer",
  month: "Month offer",
};

const CATEGORIES: { label: string; icon: ReactNode; tint: string; keyword: string }[] = [
  {
    label: "Grocery",
    icon: <ShoppingBasket className="h-5 w-5" />,
    tint: "bg-emerald-100 text-emerald-700",
    keyword: "grocery",
  },
  {
    label: "Meat & fish",
    icon: <Fish className="h-5 w-5" />,
    tint: "bg-sky-100 text-sky-700",
    keyword: "fish",
  },
  {
    label: "Bakery",
    icon: <Croissant className="h-5 w-5" />,
    tint: "bg-amber-100 text-amber-700",
    keyword: "bakery",
  },
  {
    label: "Fashion",
    icon: <Shirt className="h-5 w-5" />,
    tint: "bg-pink-100 text-pink-700",
    keyword: "fashion",
  },
  {
    label: "Hardware",
    icon: <Wrench className="h-5 w-5" />,
    tint: "bg-orange-100 text-orange-700",
    keyword: "hardware",
  },
];

function MarketPage() {
  const { user } = useAuth();
  const loc = useLiveLocation(false);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loadingOffers, setLoadingOffers] = useState(false);
  const [keyword, setKeyword] = useState("");
  const [activeSearch, setActiveSearch] = useState<string | null>(null);
  const [following, setFollowing] = useState<Set<string>>(new Set());

  const coordsRef = useRef<{ lat: number; lng: number } | null>(null);
  if (loc.status === "granted" && loc.coords) coordsRef.current = loc.coords;

  useEffect(() => {
    if (!user) return;
    void listFollowedShopIds()
      .then((ids) => setFollowing(new Set(ids as string[])))
      .catch(() => {});
  }, [user]);

  const load = async (search: string | null) => {
    const c = coordsRef.current;
    if (!c) return;
    setLoadingOffers(true);
    try {
      const res = search
        ? await searchOffers({ data: { lat: c.lat, lng: c.lng, keyword: search } })
        : await nearbyOffers({ data: { lat: c.lat, lng: c.lng } });
      setOffers(res as unknown as Offer[]);
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't load offers."));
    } finally {
      setLoadingOffers(false);
    }
  };

  useEffect(() => {
    if (loc.status !== "granted" || !loc.coords) return;
    void load(activeSearch);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loc.status, loc.coords?.lat, loc.coords?.lng, activeSearch]);

  const runSearch = (term: string) => {
    const trimmed = term.trim();
    setKeyword(trimmed);
    setActiveSearch(trimmed.length > 0 ? trimmed : null);
  };

  const toggleFollow = async (shopId: string) => {
    if (!user) {
      toast("Sign in to follow a shop", {
        description: "You'll get notified when they post a new offer.",
      });
      return;
    }
    const isFollowing = following.has(shopId);
    setFollowing((prev) => {
      const next = new Set(prev);
      if (isFollowing) next.delete(shopId);
      else next.add(shopId);
      return next;
    });
    try {
      if (isFollowing) await unfollowShop({ data: { shopId } });
      else await followShop({ data: { shopId } });
    } catch (err) {
      setFollowing((prev) => {
        const next = new Set(prev);
        if (isFollowing) next.add(shopId);
        else next.delete(shopId);
        return next;
      });
      toast.error(errorMessage(err, "Couldn't update follow."));
    }
  };

  const heading = activeSearch
    ? `Results for "${activeSearch}" · widest first`
    : "Nearby offers · within 3 km";

  const emptyText = useMemo(() => {
    if (activeSearch) return `No offers matching "${activeSearch}" within 25 km yet.`;
    return "No offers within 3 km right now — try searching to look further out.";
  }, [activeSearch]);

  return (
    <div className="min-h-screen bg-background pb-28">
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-5 py-4">
          <Link to="/" className="flex items-center gap-2">
            <DlvryLogo className="text-lg" />
            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-bold tracking-wide text-primary">
              MARKET
            </span>
          </Link>
          {!user && (
            <Link
              to="/auth"
              className="rounded-full border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              Sign in
            </Link>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-5 pt-6">
        <div className="rounded-3xl bg-[#1D5C3A] p-6 text-white">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-200">
            Local offers marketplace
          </p>
          <h1 className="mt-1.5 text-3xl font-black leading-tight">
            Fresh deals,
            <br />
            right next door.
          </h1>
          <p className="mt-2 text-sm text-emerald-100">
            Local shops post what's on offer today. See what's nearby, or search for what you need.
          </p>
          <form
            className="mt-4 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              runSearch(keyword);
            }}
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder='Search "beef", a shop name…'
                className="rounded-full border-0 bg-white pl-10 text-foreground"
              />
            </div>
            <button
              type="submit"
              className="shrink-0 rounded-full bg-[#FFD23F] px-4 text-sm font-bold text-[#1D5C3A]"
            >
              Search
            </button>
          </form>
          {activeSearch && (
            <button
              type="button"
              onClick={() => runSearch("")}
              className="mt-2 text-xs font-medium text-emerald-100 underline"
            >
              Clear search, show nearby instead
            </button>
          )}
        </div>

        <div className="mt-5">
          <p className="mb-2.5 text-sm font-bold">Browse by category</p>
          <div className="flex justify-between gap-1">
            {CATEGORIES.map((c) => (
              <button
                key={c.label}
                type="button"
                onClick={() => runSearch(c.keyword)}
                className="flex w-[60px] flex-col items-center gap-1.5"
              >
                <span className={`grid h-12 w-12 place-items-center rounded-full ${c.tint}`}>
                  {c.icon}
                </span>
                <span className="text-center text-[10.5px] text-muted-foreground">{c.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="mt-7">
          <h2 className="mb-3 text-sm font-bold">{heading}</h2>

          {loc.status !== "granted" && (
            <div className="card-soft flex items-center gap-3 p-5">
              <MapPin className="h-5 w-5 shrink-0 text-muted-foreground" />
              <div className="text-sm">
                <p className="font-medium">
                  {loc.status === "loading" || loc.status === "searching"
                    ? "Finding your location…"
                    : "Turn on location to see nearby offers"}
                </p>
                {loc.status !== "loading" && loc.status !== "searching" && (
                  <button
                    type="button"
                    onClick={loc.retry}
                    className="mt-1 text-xs font-medium text-primary underline"
                  >
                    Try again
                  </button>
                )}
              </div>
            </div>
          )}

          {loc.status === "granted" && !loadingOffers && offers.length === 0 && (
            <div className="card-soft p-8 text-center text-sm text-muted-foreground">
              {emptyText}
            </div>
          )}

          {loc.status === "granted" && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {offers.map((o) => (
                <OfferCard
                  key={o.id}
                  offer={o}
                  following={following.has(o.shop_id)}
                  onToggleFollow={() => toggleFollow(o.shop_id)}
                />
              ))}
            </div>
          )}
        </div>
      </main>

      <div className="fixed inset-x-0 bottom-5 z-30 flex justify-center">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2.5 text-xs font-bold shadow-soft"
        >
          <ArrowLeftRight className="h-3.5 w-3.5" /> Switch to Delivery mode
        </Link>
      </div>
    </div>
  );
}

function OfferCard({
  offer,
  following,
  onToggleFollow,
}: {
  offer: Offer;
  following: boolean;
  onToggleFollow: () => void;
}) {
  return (
    <div className="card-soft p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-bold">{offer.shop_name}</p>
          <p className="truncate text-sm text-muted-foreground">{offer.item_name}</p>
        </div>
        <button
          type="button"
          aria-label={following ? `Unfollow ${offer.shop_name}` : `Follow ${offer.shop_name}`}
          onClick={onToggleFollow}
          className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${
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
        <span className="text-xs text-muted-foreground">· {offer.distance_km.toFixed(1)} km</span>
      </div>
      <span className="mt-2 inline-block rounded-full bg-accent px-2.5 py-1 text-[10px] font-bold text-muted-foreground">
        {DURATION_LABEL[offer.duration]}
      </span>
    </div>
  );
}
