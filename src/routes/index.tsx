import { pageHead } from "@/lib/metadata";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { DlvryLogo } from "@/components/brand/logo";
import {
  BasketMascot,
  FishMascot,
  CroissantMascot,
  ShirtMascot,
  WrenchMascot,
  TomatoMascot,
  CarrotMascot,
} from "@/components/brand/mascots";
import marketWordmark from "@/assets/moveby-market-wordmark.webp";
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
import { Search, Bell, ArrowLeftRight, MapPin, X, ChefHat } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    ...pageHead(
      "Market",
      "Local shop offers near you in Kerala — browse what's on offer within 3 km, or search further out and follow your favourite shops.",
      "/",
    ),
    scripts: [
      {
        tag: "script" as const,
        attrs: { type: "application/ld+json" },
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "SoftwareApplication",
          name: "Moveby Market",
          applicationCategory: "ShoppingApplication",
          operatingSystem: "ANDROID",
          url: "https://www.moveby.in",
          description:
            "Moveby Market connects neighbourhood shops with nearby residents through short, time-boxed offers — browse what's on offer within 3 km, search further out by product or shop name, and follow a shop to get notified of its new offers.",
          author: {
            "@type": "Organization",
            name: "MOVEBY",
            url: "https://www.moveby.in",
            email: "moveby.in@gmail.com",
          },
          areaServed: "IN",
        }),
      },
    ],
  }),
  component: MarketHome,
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

const CATEGORIES = [
  { label: "Grocery", Icon: BasketMascot, tint: "bg-emerald-100", keyword: "grocery" },
  { label: "Meat & fish", Icon: FishMascot, tint: "bg-sky-100", keyword: "fish" },
  { label: "Bakery", Icon: CroissantMascot, tint: "bg-amber-100", keyword: "bakery" },
  { label: "Fashion", Icon: ShirtMascot, tint: "bg-pink-100", keyword: "fashion" },
  { label: "Hardware", Icon: WrenchMascot, tint: "bg-orange-100", keyword: "hardware" },
] as const;

const LAST_SEARCH_KEY = "moveby:lastSearch";

const COMPLEMENTS: Record<string, { phrase: string; related: string[] }> = {
  beef: { phrase: "Making beef curry today?", related: ["tomato", "onion", "ginger", "garlic", "coconut", "chilli", "chili"] },
  chicken: { phrase: "Chicken curry tonight?", related: ["onion", "tomato", "ginger", "garlic", "coconut"] },
  mutton: { phrase: "Mutton curry in the works?", related: ["onion", "tomato", "ginger", "garlic", "coconut"] },
  pork: { phrase: "Pork roast today?", related: ["onion", "garlic", "vinegar", "chilli", "pepper"] },
  fish: { phrase: "Cooking fish today?", related: ["lemon", "coconut", "curry leaves", "chilli", "onion", "mango"] },
  prawns: { phrase: "Prawns on the menu?", related: ["coconut", "curry leaves", "chilli", "onion"] },
  egg: { phrase: "Egg curry or omelette?", related: ["onion", "tomato", "chilli", "bread"] },
  bread: { phrase: "Fresh bread today?", related: ["butter", "jam", "egg", "milk"] },
};

function MarketHome() {
  const { user, roles, activeRole, loading } = useAuth();
  const navigate = useNavigate();
  const loc = useLiveLocation(false);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loadingOffers, setLoadingOffers] = useState(false);
  const [keyword, setKeyword] = useState("");
  const [activeSearch, setActiveSearch] = useState<string | null>(null);
  const [following, setFollowing] = useState<Set<string>>(new Set());
  const [lastSearch, setLastSearch] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem(LAST_SEARCH_KEY);
    } catch {
      return null;
    }
  });

  const coordsRef = useRef<{ lat: number; lng: number } | null>(null);
  if (loc.status === "granted" && loc.coords) coordsRef.current = loc.coords;

  useEffect(() => {
    if (!loading && user && roles.length > 0) {
      if (roles.includes("admin")) navigate({ to: "/admin", replace: true });
      else if (activeRole === "driver" && roles.includes("driver"))
        navigate({ to: "/driver", replace: true });
      else if (activeRole === "shopkeeper" && roles.includes("shopkeeper"))
        navigate({ to: "/shop", replace: true });
      else if (roles.includes("shopkeeper")) navigate({ to: "/shop", replace: true });
      else if (roles.includes("driver")) navigate({ to: "/driver", replace: true });
    }
  }, [user, roles, activeRole, loading, navigate]);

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
    if (trimmed.length > 0) {
      setLastSearch(trimmed);
      try {
        sessionStorage.setItem(LAST_SEARCH_KEY, trimmed);
      } catch {
        /* storage unavailable (private mode) — card just won't persist */
      }
    }
  };

  const dismissConversation = () => {
    setLastSearch(null);
    try {
      sessionStorage.removeItem(LAST_SEARCH_KEY);
    } catch {
      /* ignore */
    }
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
    ? `Results for "${activeSearch}" · nearest first`
    : "Nearby offers · within 3 km";

  const emptyText = useMemo(() => {
    if (activeSearch) return `No offers matching "${activeSearch}" within 25 km yet.`;
    return "No offers within 3 km right now — try searching to look further out.";
  }, [activeSearch]);

  const conversation = useMemo(() => {
    if (activeSearch || !lastSearch) return null;
    const term = lastSearch.toLowerCase();
    const entry = Object.entries(COMPLEMENTS).find(([k]) => term.includes(k));
    if (!entry) return null;
    const [, { phrase, related }] = entry;
    const matches = offers
      .filter((o) => related.some((r) => o.item_name.toLowerCase().includes(r)))
      .slice(0, 3);
    const nearbyShops = Array.from(new Map(offers.map((o) => [o.shop_id, o.shop_name])).values()).slice(0, 3);
    return { phrase, matches, nearbyShops };
  }, [activeSearch, lastSearch, offers]);

  if (loading || (user && roles.length > 0)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <DlvryLogo className="animate-pulse text-4xl" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-16">
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-5 py-3.5">
          <Link to="/" className="flex items-center gap-2">
            <DlvryLogo className="text-lg" />
          </Link>
          <div className="flex items-center gap-2">
            {!user && (
              <Link
                to="/auth"
                className="market-tap rounded-full border border-border px-3.5 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground"
              >
                Sign in
              </Link>
            )}
            <Link
              to="/delivery"
              className="market-tap inline-flex items-center gap-1.5 rounded-full bg-[#E2422B] px-3.5 py-2 text-xs font-bold text-white shadow-soft hover:bg-[#c6391f]"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" /> Moveby Delivery
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-5 pt-6">
        <div className="relative flex flex-col items-center overflow-hidden py-4 text-center">
          <span
            className="market-blob pointer-events-none absolute -left-6 top-2 h-24 w-24 rounded-full bg-[#FFD23F]/35 blur-xl"
            aria-hidden="true"
          />
          <span
            className="market-blob pointer-events-none absolute -right-4 top-10 h-28 w-28 rounded-full bg-[#E2422B]/15 blur-xl"
            style={{ animationDelay: "1.5s" }}
            aria-hidden="true"
          />
          <span
            className="market-blob pointer-events-none absolute left-1/3 bottom-0 h-20 w-20 rounded-full bg-[#4A9FD8]/15 blur-xl"
            style={{ animationDelay: "3s" }}
            aria-hidden="true"
          />
          <div className="market-mascot-bob absolute -left-1 top-8 hidden h-16 w-16 sm:block md:-left-6 md:h-24 md:w-24">
            <TomatoMascot />
          </div>
          <div
            className="market-mascot-bob absolute -right-1 top-14 hidden h-14 w-14 sm:block md:-right-6 md:h-20 md:w-20"
            style={{ animationDelay: "1.2s" }}
          >
            <CarrotMascot />
          </div>

          <img
            src={marketWordmark}
            alt="Moveby Market"
            className="relative z-10 h-14 w-auto max-w-[75%] object-contain md:h-[72px]"
          />
          <p className="relative z-10 mt-3 max-w-xs text-sm text-muted-foreground">
            Your neighbourhood's own market — fresh offers from shops just around the corner.
          </p>
        </div>

        <div className="market-card-enter relative overflow-hidden rounded-3xl bg-[#1D5C3A] p-6 text-white">
          <span className="market-blob pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-[#FFD23F]/20 blur-2xl" aria-hidden="true" />
          <p className="relative text-[11px] font-semibold uppercase tracking-wider text-emerald-200">
            Local offers marketplace
          </p>
          <h1 className="relative mt-1.5 text-3xl font-black leading-tight">
            Fresh deals,
            <br />
            right next door.
          </h1>
          <p className="relative mt-2 text-sm text-emerald-100">
            Local shops post what's on offer today. See what's nearby, or search for what you need.
          </p>
          <form
            className="relative mt-4 flex gap-2"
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
              className="market-tap shrink-0 rounded-full bg-[#FFD23F] px-4 text-sm font-bold text-[#1D5C3A]"
            >
              Search
            </button>
          </form>
          {activeSearch && (
            <button
              type="button"
              onClick={() => runSearch("")}
              className="relative mt-2 text-xs font-medium text-emerald-100 underline"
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
                className="market-tap flex w-[60px] flex-col items-center gap-1.5"
              >
                <span className={`grid h-14 w-14 place-items-center rounded-full p-2 ${c.tint}`}>
                  <c.Icon className="h-9 w-9" />
                </span>
                <span className="text-center text-[10.5px] font-medium text-muted-foreground">
                  {c.label}
                </span>
              </button>
            ))}
          </div>
        </div>

        {conversation && (
          <div className="market-card-enter card-soft relative mt-6 overflow-hidden p-4">
            <button
              type="button"
              onClick={dismissConversation}
              aria-label="Dismiss"
              className="market-tap absolute right-3 top-3 grid h-6 w-6 place-items-center rounded-full bg-muted text-muted-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
            <div className="flex items-start gap-3 pr-6">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#FFD23F]/40 text-[#1D5C3A]">
                <ChefHat className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold">{conversation.phrase}</p>
                {conversation.matches.length > 0 ? (
                  <>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      A few nearby offers that might go well with it:
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {conversation.matches.map((o) => (
                        <button
                          key={o.id}
                          type="button"
                          onClick={() => runSearch(o.item_name)}
                          className="market-tap rounded-full bg-accent px-3 py-1.5 text-xs font-semibold"
                        >
                          {o.item_name} · {fmtCurrency(o.price, o.currency)}
                        </button>
                      ))}
                    </div>
                  </>
                ) : conversation.nearbyShops.length > 0 ? (
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Nothing matching nearby yet, but {conversation.nearbyShops.join(", ")}{" "}
                    {conversation.nearbyShops.length > 1 ? "are" : "is"} close by.
                  </p>
                ) : (
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    No nearby offers to suggest just yet — check back soon.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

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
              {offers.map((o, i) => (
                <OfferCard
                  key={o.id}
                  offer={o}
                  index={i}
                  following={following.has(o.shop_id)}
                  onToggleFollow={() => toggleFollow(o.shop_id)}
                />
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

function OfferCard({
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

  return (
    <div
      className="market-card-enter card-soft market-tap p-4"
      style={{ animationDelay: `${Math.min(index, 8) * 45}ms` }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-bold">{offer.shop_name}</p>
          <p className="truncate text-sm text-muted-foreground">{offer.item_name}</p>
        </div>
        <button
          type="button"
          aria-label={following ? `Unfollow ${offer.shop_name}` : `Follow ${offer.shop_name}`}
          onClick={() => {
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
        <span className="text-xs text-muted-foreground">· {offer.distance_km.toFixed(1)} km</span>
      </div>
      <span className="mt-2 inline-block rounded-full bg-accent px-2.5 py-1 text-[10px] font-bold text-muted-foreground">
        {DURATION_LABEL[offer.duration]}
      </span>
    </div>
  );
}
