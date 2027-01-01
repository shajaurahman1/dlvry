import { pageHead } from "@/lib/metadata";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { DlvryLogo } from "@/components/brand/logo";
import marketWordmark from "@/assets/moveby-market-wordmark.webp";
import heroCollage from "@/assets/market/hero-collage.webp";
import { useAuth } from "@/lib/auth";
import { useLiveLocation } from "@/lib/geo";
import {
  nearbyOffers,
  nearbyServiceOffers,
  searchOffers,
  searchShops,
  followShop,
  unfollowShop,
  listFollowedShopIds,
} from "@/lib/offers.functions";
import { fmtCurrency } from "@/lib/orders";
import { errorMessage } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { toast } from "sonner";
import { OfferCard, type Offer } from "@/components/market/offer-card";
import { VerifiedBadge } from "@/components/market/verified-badge";
import { MARKET_CATEGORIES, getShopCategoryOption } from "@/lib/market-categories";
import { ServiceCategoryGrid } from "@/components/market/service-category-grid";
import { RateTicker } from "@/components/market/rate-ticker";
import { isChristmasActive } from "@/lib/christmas";
import { GoogleSignInButton } from "@/components/auth/google-signin-button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import snowflakeDecor from "@/assets/decor/christmas/snowflake.webp";
import santaHatDecor from "@/assets/decor/christmas/santa-hat.webp";
import {
  Search,
  ArrowRight,
  MapPin,
  X,
  Sparkles,
  HandCoins,
  BellRing,
  Radar,
  Store,
  Truck,
} from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    ...pageHead(
      "Market",
      "Local shop offers near you in Kerala — browse what's on offer within 10 km, or search further out and follow your favourite shops.",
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
            "Moveby Market connects neighbourhood shops with nearby residents through short, time-boxed offers — browse what's on offer within 10 km, search further out by product or shop name, and follow a shop to get notified of its new offers.",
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

const TRUST_POINTS = [
  {
    Icon: Radar,
    title: "Hyperlocal first",
    body: "Offers within 10 km show up first, nearest to farthest.",
  },
  {
    Icon: HandCoins,
    title: "Straight to the shop",
    body: "No middleman markup — the price is what the shop set.",
  },
  {
    Icon: BellRing,
    title: "Follow, don't refresh",
    body: "Tap Follow on a shop and hear about its next offer.",
  },
] as const;

const LAST_SEARCH_KEY = "moveby:lastSearch";

interface ShopMatch {
  id: string;
  shop_name: string;
  shop_category: string;
  shop_photo_url: string | null;
  rating_avg: number;
  rating_count: number;
  gst_verified_at: string | null;
  distance_km: number;
}

const COMPLEMENTS: Record<string, { phrase: string; related: string[] }> = {
  beef: {
    phrase: "Making beef curry today?",
    related: ["tomato", "onion", "ginger", "garlic", "coconut", "chilli", "chili"],
  },
  chicken: {
    phrase: "Chicken curry tonight?",
    related: ["onion", "tomato", "ginger", "garlic", "coconut"],
  },
  mutton: {
    phrase: "Mutton curry in the works?",
    related: ["onion", "tomato", "ginger", "garlic", "coconut"],
  },
  pork: {
    phrase: "Pork roast today?",
    related: ["onion", "garlic", "vinegar", "chilli", "pepper"],
  },
  fish: {
    phrase: "Cooking fish today?",
    related: ["lemon", "coconut", "curry leaves", "chilli", "onion", "mango"],
  },
  prawns: {
    phrase: "Prawns on the menu?",
    related: ["coconut", "curry leaves", "chilli", "onion"],
  },
  egg: { phrase: "Egg curry or omelette?", related: ["onion", "tomato", "chilli", "bread"] },
  bread: { phrase: "Fresh bread today?", related: ["butter", "jam", "egg", "milk"] },
};

function MarketHome() {
  const { user, roles, loading } = useAuth();
  const loc = useLiveLocation(false);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loadingOffers, setLoadingOffers] = useState(false);
  const [shopMatches, setShopMatches] = useState<ShopMatch[]>([]);
  const [radiusKm, setRadiusKm] = useState(10);
  const [serviceOffers, setServiceOffers] = useState<Offer[]>([]);
  const [keyword, setKeyword] = useState("");
  const [activeSearch, setActiveSearch] = useState<string | null>(null);
  const [following, setFollowing] = useState<Set<string>>(new Set());
  const [listVentureOpen, setListVentureOpen] = useState(false);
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
      if (search) {
        const [offerRes, shopRes] = await Promise.all([
          searchOffers({ data: { lat: c.lat, lng: c.lng, keyword: search, radiusKm } }),
          searchShops({ data: { lat: c.lat, lng: c.lng, keyword: search, radiusKm } }),
        ]);
        setOffers(offerRes as unknown as Offer[]);
        setShopMatches(shopRes as unknown as ShopMatch[]);
      } else {
        const res = await nearbyOffers({ data: { lat: c.lat, lng: c.lng, radiusKm } });
        setOffers(res as unknown as Offer[]);
        setShopMatches([]);
      }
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
  }, [loc.status, loc.coords?.lat, loc.coords?.lng, activeSearch, radiusKm]);

  useEffect(() => {
    if (loc.status !== "granted" || !loc.coords) return;
    const c = loc.coords;
    nearbyServiceOffers({ data: { lat: c.lat, lng: c.lng, radiusKm } })
      .then((res) => setServiceOffers(res as unknown as Offer[]))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loc.status, loc.coords?.lat, loc.coords?.lng, radiusKm]);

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
    : `Today's offers · within ${radiusKm} km`;

  const emptyText = useMemo(() => {
    if (activeSearch) return `No offers matching "${activeSearch}" within ${radiusKm} km yet.`;
    return `No offers within ${radiusKm} km right now — try widening the range or searching further out.`;
  }, [activeSearch, radiusKm]);

  const conversation = useMemo(() => {
    if (activeSearch || !lastSearch) return null;
    const term = lastSearch.toLowerCase();
    const entry = Object.entries(COMPLEMENTS).find(([k]) => term.includes(k));
    if (!entry) return null;
    const [, { phrase, related }] = entry;
    const matches = offers
      .filter((o) => related.some((r) => o.item_name.toLowerCase().includes(r)))
      .slice(0, 3);
    const nearbyShops = Array.from(
      new Map(offers.map((o) => [o.shop_id, o.shop_name])).values(),
    ).slice(0, 3);
    return { phrase, matches, nearbyShops };
  }, [activeSearch, lastSearch, offers]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <DlvryLogo className="animate-pulse text-4xl" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 bg-navy">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-5 pt-3">
          <div className="flex items-center gap-3">
            <Link to="/" className="flex items-center gap-2">
              <DlvryLogo className="text-base" tone="light" />
            </Link>
            <div className="hidden leading-tight sm:block">
              <p className="flex items-center gap-1 text-[11px] text-white/70">
                <MapPin className="h-3 w-3" /> Deliver to
              </p>
              <p className="text-xs font-bold text-white">
                {loc.status === "granted" ? `Your area, within ${radiusKm} km` : "Kerala"}
              </p>
            </div>
          </div>
          {!user ? (
            <button
              type="button"
              onClick={() => setListVentureOpen(true)}
              className="market-tap shrink-0 rounded-full bg-secondary px-4 py-1.5 text-xs font-bold text-secondary-foreground hover:bg-secondary/90"
            >
              List your venture
            </button>
          ) : roles.length === 0 ? (
            <Link
              to="/onboarding"
              search={{ role: "shopkeeper" }}
              className="market-tap shrink-0 rounded-full bg-secondary px-4 py-1.5 text-xs font-bold text-secondary-foreground hover:bg-secondary/90"
            >
              List your venture
            </Link>
          ) : null}
        </div>
        <div className="mx-auto max-w-5xl px-5 pb-3 pt-2.5">
          <form
            className="flex gap-0"
            onSubmit={(e) => {
              e.preventDefault();
              runSearch(keyword);
            }}
          >
            <select
              aria-label="Category"
              onChange={(e) => {
                if (e.target.value) runSearch(e.target.value);
              }}
              defaultValue=""
              className="market-tap hidden shrink-0 rounded-l-md border-0 border-r border-border bg-muted px-2 text-xs font-semibold text-foreground sm:block"
            >
              <option value="">All</option>
              {MARKET_CATEGORIES.map((c) => (
                <option key={c.slug} value={c.label}>
                  {c.label}
                </option>
              ))}
            </select>
            <Input
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder='Search "beef", a shop name…'
              className="h-11 rounded-l-md rounded-r-none border-0 bg-card pl-4 text-foreground sm:rounded-l-none"
            />
            <button
              type="submit"
              aria-label="Search"
              className="market-tap grid h-11 w-12 shrink-0 place-items-center rounded-r-md bg-primary text-primary-foreground hover:bg-primary/90"
            >
              <Search className="h-5 w-5" />
            </button>
          </form>
        </div>
      </header>

      {/* Hero */}
      <section className="relative isolate overflow-hidden bg-navy">
        <div className="mx-auto w-full max-w-[1600px]">
          <div className="relative h-[380px] w-full sm:h-[440px] md:h-[500px] lg:h-[540px] xl:h-[580px]">
            <img
              src={heroCollage}
              alt="Fresh groceries, meat, fish, bakery, fashion and hardware from shops near you"
              className="h-full w-full object-cover object-bottom"
            />
            <div className="absolute inset-0 flex flex-col items-start justify-start px-5 pt-8 sm:px-8 sm:pt-10 md:pt-12">
              <img
                src={marketWordmark}
                alt="Moveby Market"
                className="h-14 w-auto object-contain brightness-0 invert sm:h-20 md:h-24 lg:h-28"
              />
              <p className="mt-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/70 sm:text-[11px]">
                Local offers marketplace
              </p>
              <h1 className="font-hero mt-1 text-lg leading-none tracking-wide text-white sm:text-xl md:text-2xl">
                NEARBY
              </h1>
              <Link
                to="/"
                hash="browse"
                className="market-tap mt-4 inline-flex rounded-full bg-primary px-5 py-2 text-xs font-bold text-primary-foreground hover:bg-primary/90 sm:mt-5 sm:px-6 sm:py-2.5 sm:text-sm"
              >
                Explore Market
              </Link>
            </div>
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 h-16 sm:h-24 md:h-32"
              style={{
                background: "linear-gradient(to bottom, transparent, var(--color-background))",
              }}
            />
            {isChristmasActive() && (
              <img
                src={snowflakeDecor}
                alt=""
                className="pointer-events-none absolute right-4 top-4 h-10 w-10 opacity-70 sm:right-6 sm:top-6 sm:h-14 sm:w-14"
              />
            )}
          </div>
        </div>
      </section>

      <RateTicker onSelect={runSearch} />

      <main className="mx-auto max-w-5xl px-5 pt-6">
        {activeSearch && (
          <button
            type="button"
            onClick={() => runSearch("")}
            className="mt-4 text-xs font-medium text-link underline"
          >
            Clear search, show nearby instead
          </button>
        )}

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

        {/* Searching a shop by name shows its storefront instead of a
            scattered pile of individual offer cards. */}
        {activeSearch && shopMatches.length > 0 ? (
          <section className="py-6">
            <h2 className="font-display mb-3 text-lg text-foreground">
              Shops matching &quot;{activeSearch}&quot;
            </h2>
            <div className="space-y-3">
              {shopMatches.map((s) => (
                <Link
                  key={s.id}
                  to="/market/shop/$id"
                  params={{ id: s.id }}
                  className="card-soft market-tap flex items-center gap-3 p-4"
                >
                  {s.shop_photo_url ? (
                    <img
                      src={s.shop_photo_url}
                      alt=""
                      className="h-14 w-14 shrink-0 rounded-2xl object-cover"
                    />
                  ) : (
                    <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
                      <Store className="h-6 w-6" />
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1 truncate text-sm font-bold">
                      <span className="truncate">{s.shop_name}</span>
                      {s.gst_verified_at && <VerifiedBadge className="h-3.5 w-3.5" />}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {getShopCategoryOption(s.shop_category)?.label ?? "Shop"} ·{" "}
                      {s.distance_km.toFixed(1)} km
                      {s.rating_count > 0 && <> · ★ {s.rating_avg.toFixed(1)}</>}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                </Link>
              ))}
            </div>
          </section>
        ) : (
          <section className="py-6">
            <h2 className="font-display mb-3 text-lg text-foreground">{heading}</h2>

            {loc.status === "granted" && (
              <div className="mb-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-semibold text-muted-foreground">Distance</span>
                  <span className="text-xs font-semibold text-muted-foreground">
                    within {radiusKm} km
                  </span>
                </div>
                <Slider
                  value={[radiusKm]}
                  onValueChange={([v]) => setRadiusKm(v)}
                  min={1}
                  max={10}
                  step={1}
                  className="mt-2"
                />
              </div>
            )}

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

            {loc.status === "granted" && offers.length > 0 && (
              <div className="hscroll -mx-5 px-5 pb-2">
                {offers.map((o, i) => (
                  <div key={o.id} className="w-56 shrink-0">
                    <OfferCard
                      offer={o}
                      index={i}
                      following={following.has(o.shop_id)}
                      onToggleFollow={() => toggleFollow(o.shop_id)}
                    />
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Browse the market */}
        <section id="browse" className="scroll-mt-28 py-6">
          <h2 className="font-display mb-3 text-lg text-foreground">Browse the market</h2>
          <div className="hscroll -mx-5 px-5 pb-2">
            {MARKET_CATEGORIES.map((c, i) => (
              <Link
                key={c.slug}
                to="/market/$category"
                params={{ category: c.slug }}
                style={{ animationDelay: `${i * 40}ms` }}
                className="market-tap market-card-enter card-soft relative w-32 shrink-0 overflow-hidden"
              >
                <img src={c.photo} alt="" className="h-28 w-full object-cover" />
                {isChristmasActive() && c.slug === "grocery" && (
                  <img
                    src={snowflakeDecor}
                    alt=""
                    className="pointer-events-none absolute left-1.5 top-1.5 h-6 w-6 opacity-90 drop-shadow"
                  />
                )}
                {isChristmasActive() && c.slug === "bakery" && (
                  <img
                    src={santaHatDecor}
                    alt=""
                    className="pointer-events-none absolute -left-1 -top-1.5 h-8 w-8 rotate-[-18deg] drop-shadow"
                  />
                )}
                <div className={`h-1.5 bg-gradient-to-r ${c.gradient}`} />
                <p className="px-2.5 py-2 text-center text-sm font-bold text-foreground">
                  {c.label}
                </p>
              </Link>
            ))}
          </div>
        </section>

        {/* Services, card-style and nearby-only — distinct from the big poster
            carousel further down, which isn't filtered by distance */}
        {!activeSearch && loc.status === "granted" && serviceOffers.length > 0 && (
          <section className="py-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display mb-3 text-lg text-foreground">Services</h2>
            </div>
            <div className="hscroll -mx-5 px-5 pb-2">
              {serviceOffers.map((o, i) => (
                <div key={o.id} className="w-56 shrink-0">
                  <OfferCard
                    offer={o}
                    index={i}
                    following={following.has(o.shop_id)}
                    onToggleFollow={() => toggleFollow(o.shop_id)}
                  />
                </div>
              ))}
            </div>
          </section>
        )}

        <ServiceCategoryGrid />

        <div className="flex flex-col gap-4 py-2">
          <ShopkeeperPromo
            signedIn={!!user}
            needsRole={!!user && roles.length === 0}
            onSignInClick={() => setListVentureOpen(true)}
          />
          <DeliveryPromo />
        </div>
      </main>

      {/* Trust band */}
      <section className="mt-6 bg-navy pt-12 pb-shell">
        <div className="mx-auto max-w-5xl px-5">
          <h2 className="font-display text-center text-2xl text-white">
            Why neighbours choose MOVEBY
          </h2>
          <div className="mt-8 grid gap-6 sm:grid-cols-3">
            {TRUST_POINTS.map((t) => (
              <div key={t.title} className="market-lift flex flex-col items-center text-center">
                <span className="grid h-14 w-14 place-items-center rounded-full bg-primary text-primary-foreground">
                  <t.Icon className="h-6 w-6" />
                </span>
                <p className="mt-4 text-sm font-bold text-white">{t.title}</p>
                <p className="mt-1.5 text-xs text-white/60">{t.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <Dialog open={listVentureOpen} onOpenChange={setListVentureOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Sign in to list your venture</DialogTitle>
            <DialogDescription>
              One tap with Google — we'll bring you straight back here to set up your listing.
            </DialogDescription>
          </DialogHeader>
          <GoogleSignInButton />
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ShopkeeperPromo({
  signedIn,
  needsRole,
  onSignInClick,
}: {
  signedIn: boolean;
  needsRole: boolean;
  onSignInClick: () => void;
}) {
  if (signedIn && !needsRole) return null;
  return (
    <div className="market-card-enter card-elevated flex flex-col items-start gap-3 p-6">
      <span className="grid h-10 w-10 place-items-center rounded-full bg-primary/10 text-primary">
        <Store className="h-5 w-5" />
      </span>
      <p className="font-display text-lg text-foreground">Got a business, skill, or service?</p>
      <p className="-mt-2 text-sm text-muted-foreground">
        Shop, tuition, plumbing, salon, blood donation drive — list it and reach everyone nearby.
      </p>
      {signedIn ? (
        <Link
          to="/onboarding"
          search={{ role: "shopkeeper" }}
          className="market-tap rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          List your venture
        </Link>
      ) : (
        <button
          type="button"
          onClick={onSignInClick}
          className="market-tap rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          List your venture
        </button>
      )}
    </div>
  );
}

function DeliveryPromo() {
  return (
    <div className="market-card-enter card-elevated flex flex-col items-start gap-3 p-6">
      <span className="grid h-10 w-10 place-items-center rounded-full bg-primary/10 text-primary">
        <Truck className="h-5 w-5" />
      </span>
      <p className="font-display text-lg text-foreground">Interested in delivering?</p>
      <p className="-mt-2 text-sm text-muted-foreground">
        Pick up nearby delivery requests and earn money on your own time.
      </p>
      <Link
        to="/delivery"
        className="market-tap inline-flex items-center gap-1.5 rounded-full border border-border px-5 py-2 text-sm font-semibold text-foreground hover:bg-accent"
      >
        Discover Delivery <ArrowRight className="h-3.5 w-3.5" />
      </Link>
    </div>
  );
}
