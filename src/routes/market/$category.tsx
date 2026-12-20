import { pageHead } from "@/lib/metadata";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { DlvryLogo } from "@/components/brand/logo";
import { useAuth } from "@/lib/auth";
import { useLiveLocation } from "@/lib/geo";
import { searchOffers, followShop, unfollowShop, listFollowedShopIds } from "@/lib/offers.functions";
import { errorMessage } from "@/lib/utils";
import { toast } from "sonner";
import { OfferCard, type Offer } from "@/components/market/offer-card";
import { getCategoryBySlug } from "@/lib/market-categories";
import { ArrowLeft, MapPin } from "lucide-react";

export const Route = createFileRoute("/market/$category")({
  loader: ({ params }) => {
    const category = getCategoryBySlug(params.category);
    if (!category) throw notFound();
    return { category };
  },
  head: ({ params }) => {
    const category = getCategoryBySlug(params.category);
    return pageHead(
      category ? `${category.label} — Market` : "Market",
      category
        ? `${category.label} offers near you in Kerala — browse what's on offer within 25 km and follow your favourite shops.`
        : "Browse local shop offers near you in Kerala.",
      `/market/${params.category}`,
    );
  },
  component: CategoryPage,
});

function CategoryPage() {
  const { category } = Route.useLoaderData();
  const { user } = useAuth();
  const loc = useLiveLocation(false);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loadingOffers, setLoadingOffers] = useState(false);
  const [following, setFollowing] = useState<Set<string>>(new Set());
  const coordsRef = useRef<{ lat: number; lng: number } | null>(null);
  if (loc.status === "granted" && loc.coords) coordsRef.current = loc.coords;

  useEffect(() => {
    if (!user) return;
    void listFollowedShopIds()
      .then((ids) => setFollowing(new Set(ids as string[])))
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    if (loc.status !== "granted" || !loc.coords) return;
    const c = loc.coords;
    setLoadingOffers(true);
    Promise.all(
      category.keywords.map((keyword) => searchOffers({ data: { lat: c.lat, lng: c.lng, keyword } })),
    )
      .then((results) => {
        const byId = new Map<string, Offer>();
        for (const res of results) {
          for (const o of res as unknown as Offer[]) byId.set(o.id, o);
        }
        setOffers(Array.from(byId.values()).sort((a, b) => a.distance_km - b.distance_km));
      })
      .catch((err) => toast.error(errorMessage(err, "Couldn't load offers.")))
      .finally(() => setLoadingOffers(false));
  }, [loc.status, loc.coords?.lat, loc.coords?.lng, category]);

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

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-5 py-3">
          <Link to="/" className="flex items-center gap-2">
            <DlvryLogo className="text-base" />
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 pt-8 pb-20">
        <Link
          to="/"
          className="market-tap inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Market
        </Link>

        <div
          className={`market-card-enter mt-4 flex items-center gap-4 overflow-hidden rounded-3xl bg-gradient-to-r p-6 shadow-sm ${category.gradient}`}
        >
          <div>
            <h1 className="font-display text-2xl text-white sm:text-3xl">{category.label}</h1>
            <p className="mt-1 text-sm font-medium text-white/85">Offers near you, nearest first</p>
          </div>
          <img
            src={category.photo}
            alt=""
            className="ml-auto h-20 w-20 shrink-0 rounded-2xl object-cover shadow-md"
          />
        </div>

        <section className="py-6">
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
              No {category.label.toLowerCase()} offers nearby right now — check back soon.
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
