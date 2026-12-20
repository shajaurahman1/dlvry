import { pageHead } from "@/lib/metadata";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { DlvryLogo } from "@/components/brand/logo";
import marketWordmark from "@/assets/moveby-market-wordmark.webp";
import heroMarketPhoto from "@/assets/market/hero-market.webp";
import groceryPhoto from "@/assets/market/grocery.webp";
import fishPhoto from "@/assets/market/fish.webp";
import meatPhoto from "@/assets/market/meat.webp";
import bakeryPhoto from "@/assets/market/bakery.webp";
import fashionPhoto from "@/assets/market/fashion.webp";
import hardwarePhoto from "@/assets/market/hardware.webp";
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
  ArrowRight,
  MapPin,
  X,
  Sparkles,
  HandCoins,
  BellRing,
  Radar,
} from "lucide-react";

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
  { label: "Grocery", photo: groceryPhoto, gradient: "from-emerald-400 to-emerald-600", keyword: "grocery" },
  { label: "Meat & fish", photo: fishPhoto, gradient: "from-sky-400 to-blue-600", keyword: "fish" },
  { label: "Bakery", photo: bakeryPhoto, gradient: "from-amber-300 to-orange-500", keyword: "bakery" },
  { label: "Fashion", photo: fashionPhoto, gradient: "from-pink-400 to-rose-500", keyword: "fashion" },
  { label: "Hardware", photo: hardwarePhoto, gradient: "from-violet-400 to-indigo-600", keyword: "hardware" },
] as const;

const TRUST_POINTS = [
  { Icon: Radar, title: "Hyperlocal first", body: "Offers within 3 km show up first, nearest to farthest." },
  { Icon: HandCoins, title: "Straight to the shop", body: "No middleman markup — the price is what the shop set." },
  { Icon: BellRing, title: "Follow, don't refresh", body: "Tap the bell on a shop and hear about its next offer." },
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
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-3">
          <Link to="/" className="flex items-center gap-2">
            <DlvryLogo className="text-base" />
          </Link>
          {!user ? (
            <Link
              to="/auth"
              className="text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              Sign in as a shopkeeper
            </Link>
          ) : roles.length === 0 ? (
            <Link
              to="/onboarding"
              search={{ role: "shopkeeper" }}
              className="text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              List your shop
            </Link>
          ) : null}
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5">
        {/* Hero */}
        <section className="pt-10 pb-8 md:pt-14">
          <div className="grid items-center gap-8 md:grid-cols-2">
            <div>
              <img src={marketWordmark} alt="Moveby Market" className="h-10 w-auto object-contain md:h-12" />
              <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
                Local offers marketplace
              </p>
              <h1 className="mt-2 text-4xl font-bold leading-[1.1] text-foreground md:text-5xl">
                Fresh deals,{" "}
                <span className="font-serif-italic font-normal text-primary">right next door.</span>
              </h1>
              <p className="mt-4 max-w-md text-base text-muted-foreground">
                Local shops post what's on offer today. See what's nearby, or search for what you need —
                a shop name, or just "beef."
              </p>
              <form
                className="mt-6 flex max-w-md gap-2"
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
                    className="h-11 rounded-full border-border bg-card pl-10"
                  />
                </div>
                <button
                  type="submit"
                  className="market-tap shrink-0 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
                >
                  Search
                </button>
              </form>
              {activeSearch && (
                <button
                  type="button"
                  onClick={() => runSearch("")}
                  className="mt-2 text-xs font-medium text-primary underline"
                >
                  Clear search, show nearby instead
                </button>
              )}
            </div>

            <div
              className="market-card-enter relative hidden overflow-hidden rounded-[28px] md:block"
              style={{ aspectRatio: "4 / 3" }}
              aria-hidden="true"
            >
              <img
                src={heroMarketPhoto}
                alt=""
                className="absolute inset-0 h-full w-full object-cover"
              />
              <div
                className="absolute inset-0"
                style={{
                  background: "linear-gradient(180deg, rgba(10,40,24,0) 38%, rgba(8,32,20,0.82) 100%)",
                }}
              />
              <div className="relative flex h-full flex-col justify-end p-7 text-white">
                <p className="text-sm font-medium text-emerald-100">This week on Moveby Market</p>
                <p className="mt-1 text-xl font-bold">Your corner shop, one tap away.</p>
              </div>
            </div>
          </div>
        </section>

        {/* Categories */}
        <section className="py-6">
          <p className="mb-3 text-sm font-bold text-foreground">Browse by category</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {CATEGORIES.map((c, i) => (
              <button
                key={c.label}
                type="button"
                onClick={() => runSearch(c.keyword)}
                style={{ animationDelay: `${i * 50}ms` }}
                className={`market-tap market-card-enter relative flex h-36 flex-col justify-between overflow-hidden rounded-3xl bg-gradient-to-br p-4 text-left shadow-sm sm:h-40 ${c.gradient}`}
              >
                <span className="relative z-10 text-sm font-bold text-white drop-shadow-sm sm:text-base">
                  {c.label}
                </span>
                <img
                  src={c.photo}
                  alt=""
                  className="absolute -bottom-3 -right-3 h-24 w-24 rounded-2xl object-cover shadow-lg ring-4 ring-white/30 sm:h-28 sm:w-28"
                />
              </button>
            ))}
          </div>
        </section>

        {/* Trust row */}
        <section className="grid gap-3 py-6 sm:grid-cols-3">
          {TRUST_POINTS.map((t) => (
            <div key={t.title} className="card-soft p-5">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-primary/10 text-primary">
                <t.Icon className="h-5 w-5" />
              </span>
              <p className="mt-3 text-sm font-bold">{t.title}</p>
              <p className="mt-1 text-xs text-muted-foreground">{t.body}</p>
            </div>
          ))}
        </section>

        {/* Delivery interstitial */}
        <section className="py-6">
          <div className="card-elevated flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-bold">Need something delivered too?</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Moveby Delivery connects you with a nearby rider for anything that needs a doorstep drop-off.
              </p>
            </div>
            <Link
              to="/delivery"
              className="market-tap inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border px-4 py-2 text-sm font-semibold text-foreground hover:bg-accent"
            >
              Switch to Delivery <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </section>

        {conversation && (
          <div className="market-card-enter card-soft relative mt-2 mb-6 overflow-hidden p-4">
            <button
              type="button"
              onClick={dismissConversation}
              aria-label="Dismiss"
              className="market-tap absolute right-3 top-3 grid h-6 w-6 place-items-center rounded-full bg-muted text-muted-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
            <div className="flex items-start gap-3 pr-6">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                <Sparkles className="h-5 w-5" />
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

        {/* Offers */}
        <section className="py-6 pb-20">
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
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
        </section>
      </main>
    </div>
  );
}

const CATEGORY_PHOTO: Record<string, string> = {
  fish: fishPhoto,
  prawns: fishPhoto,
  beef: meatPhoto,
  chicken: meatPhoto,
  mutton: meatPhoto,
  pork: meatPhoto,
  egg: meatPhoto,
  bakery: bakeryPhoto,
  bread: bakeryPhoto,
  shirt: fashionPhoto,
  cloth: fashionPhoto,
  fashion: fashionPhoto,
  tool: hardwarePhoto,
  hardware: hardwarePhoto,
};

function guessCategoryPhoto(itemName: string) {
  const term = itemName.toLowerCase();
  const match = Object.entries(CATEGORY_PHOTO).find(([k]) => term.includes(k));
  return match ? match[1] : groceryPhoto;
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
  const photo = guessCategoryPhoto(offer.item_name);

  return (
    <div
      className="market-card-enter card-soft market-tap overflow-hidden"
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
    </div>
  );
}
