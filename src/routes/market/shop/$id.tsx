import { pageHead } from "@/lib/metadata";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { DlvryLogo } from "@/components/brand/logo";
import { useAuth } from "@/lib/auth";
import { getShopProfile, followShop, unfollowShop, listFollowedShopIds } from "@/lib/offers.functions";
import { errorMessage } from "@/lib/utils";
import { toast } from "sonner";
import { OfferCard, type Offer } from "@/components/market/offer-card";
import { ArrowLeft, Bell, MapPin, Phone, Star } from "lucide-react";

export const Route = createFileRoute("/market/shop/$id")({
  head: () => pageHead("Shop", "A local shop's current offers on MOVEBY Market.", "/market"),
  component: ShopProfilePage,
});

interface Shop {
  id: string;
  shop_name: string;
  shop_category: string;
  address: string;
  shop_phone: string | null;
  shop_photo_url: string | null;
  rating_avg: number;
  rating_count: number;
}

function ShopProfilePage() {
  const { id } = Route.useParams();
  const { user } = useAuth();
  const [shop, setShop] = useState<Shop | null>(null);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [following, setFollowing] = useState(false);
  const [busyFollow, setBusyFollow] = useState(false);

  useEffect(() => {
    setLoading(true);
    getShopProfile({ data: { id } })
      .then((res) => {
        setShop(res.shop as unknown as Shop);
        setOffers(res.offers as unknown as Offer[]);
      })
      .catch((err) => {
        setNotFound(true);
        toast.error(errorMessage(err, "Couldn't load this shop."));
      })
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    if (!user) return;
    void listFollowedShopIds()
      .then((ids) => setFollowing((ids as string[]).includes(id)))
      .catch(() => {});
  }, [user, id]);

  const toggleFollow = async () => {
    if (!user) {
      toast("Sign in to follow a shop", {
        description: "You'll get notified when they post a new offer.",
      });
      return;
    }
    const prev = following;
    setFollowing(!prev);
    setBusyFollow(true);
    try {
      if (prev) await unfollowShop({ data: { shopId: id } });
      else await followShop({ data: { shopId: id } });
    } catch (err) {
      setFollowing(prev);
      toast.error(errorMessage(err, "Couldn't update follow."));
    } finally {
      setBusyFollow(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 bg-navy">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-5 py-3">
          <Link to="/" className="flex items-center gap-2">
            <DlvryLogo className="text-base" tone="light" />
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 pt-8 pb-shell">
        <Link
          to="/"
          className="market-tap inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Market
        </Link>

        {loading && (
          <div className="card-soft mt-4 p-8 text-center text-sm text-muted-foreground">Loading…</div>
        )}

        {!loading && notFound && (
          <div className="card-soft mt-4 p-8 text-center text-sm text-muted-foreground">
            This shop isn't available anymore.
          </div>
        )}

        {!loading && shop && (
          <>
            <div className="market-card-enter mt-4 flex items-center gap-4 overflow-hidden rounded-3xl bg-gradient-to-r from-primary to-primary/70 p-6 shadow-sm">
              <div className="min-w-0">
                <h1 className="font-display truncate text-2xl text-white sm:text-3xl">
                  {shop.shop_name}
                </h1>
                <p className="mt-1 flex items-center gap-1.5 text-sm font-medium text-white/85">
                  <MapPin className="h-3.5 w-3.5 shrink-0" /> {shop.address}
                </p>
                {shop.rating_count > 0 && (
                  <p className="mt-1 flex items-center gap-1.5 text-sm font-medium text-white/85">
                    <Star className="h-3.5 w-3.5 shrink-0 fill-amber-300 text-amber-300" />
                    {shop.rating_avg.toFixed(1)} ({shop.rating_count} ratings)
                  </p>
                )}
                <div className="mt-3 flex flex-wrap gap-2">
                  {shop.shop_phone && (
                    <a
                      href={`tel:${shop.shop_phone}`}
                      className="market-tap inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-primary"
                    >
                      <Phone className="h-3.5 w-3.5" /> Call shop
                    </a>
                  )}
                  <button
                    type="button"
                    disabled={busyFollow}
                    onClick={toggleFollow}
                    className={`market-tap inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold ${
                      following ? "bg-white text-primary" : "bg-navy-light text-white"
                    }`}
                  >
                    <Bell className="h-3.5 w-3.5" fill={following ? "currentColor" : "none"} />
                    {following ? "Following" : "Follow"}
                  </button>
                </div>
              </div>
              {shop.shop_photo_url && (
                <img
                  src={shop.shop_photo_url}
                  alt=""
                  className="ml-auto h-20 w-20 shrink-0 rounded-2xl object-cover shadow-md"
                />
              )}
            </div>

            <section className="py-6">
              <h2 className="font-display mb-3 text-lg text-foreground">Current offers</h2>
              {offers.length === 0 && (
                <div className="card-soft p-8 text-center text-sm text-muted-foreground">
                  No active offers right now — check back soon.
                </div>
              )}
              {offers.length > 0 && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {offers.map((o, i) => (
                    <OfferCard
                      key={o.id}
                      offer={o}
                      index={i}
                      following={following}
                      onToggleFollow={toggleFollow}
                    />
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
