import { pageHead } from "@/lib/metadata";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { DlvryLogo } from "@/components/brand/logo";
import { useAuth } from "@/lib/auth";
import { useLiveLocation } from "@/lib/geo";
import { getOffer, followShop, unfollowShop, listFollowedShopIds } from "@/lib/offers.functions";
import { errorMessage } from "@/lib/utils";
import { fmtCurrency } from "@/lib/orders";
import { toast } from "sonner";
import { DURATION_LABEL } from "@/components/market/offer-card";
import { VerifiedBadge } from "@/components/market/verified-badge";
import { getCategoryBySlug, getServiceCategoryBySlug } from "@/lib/market-categories";
import { formatDistanceToNow } from "date-fns";
import {
  ArrowLeft,
  Bell,
  ImageOff,
  MapPin,
  Navigation,
  Phone,
  Share2,
  Star,
  Store,
} from "lucide-react";

export const Route = createFileRoute("/market/offer/$id")({
  head: () => pageHead("Offer", "Local shop offer on MOVEBY Market.", "/market", { noindex: true }),
  component: OfferDetailPage,
});

interface OfferDetail {
  id: string;
  shop_id: string;
  item_name: string;
  category: string | null;
  photo_url: string | null;
  price: number;
  unit: string | null;
  duration: "day" | "week" | "month";
  posted_at: string;
  expires_at: string;
  shop_name: string;
  shop_category: string;
  shop_phone: string | null;
  address: string;
  latitude: number;
  longitude: number;
  shop_photo_url: string | null;
  rating_avg: number;
  rating_count: number;
  currency: string | null;
  distance_km: number | null;
  gst_verified_at: string | null;
  promo_note: string | null;
  description: string | null;
}

function OfferDetailPage() {
  const { id } = Route.useParams();
  const { user } = useAuth();
  const loc = useLiveLocation(false);
  const [offer, setOffer] = useState<OfferDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [following, setFollowing] = useState(false);
  const [busyFollow, setBusyFollow] = useState(false);

  useEffect(() => {
    if (!user) return;
    void listFollowedShopIds()
      .then((ids) => setFollowing((ids as string[]).includes(offer?.shop_id ?? "")))
      .catch(() => {});
  }, [user, offer?.shop_id]);

  useEffect(() => {
    setLoading(true);
    const coords = loc.status === "granted" ? loc.coords : undefined;
    getOffer({ data: { id, lat: coords?.lat, lng: coords?.lng } })
      .then((res) => setOffer(res as unknown as OfferDetail))
      .catch((err) => {
        setNotFound(true);
        toast.error(errorMessage(err, "Couldn't load this offer."));
      })
      .finally(() => setLoading(false));
  }, [id, loc.status, loc.coords?.lat, loc.coords?.lng]);

  const toggleFollow = async () => {
    if (!offer) return;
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
      if (prev) await unfollowShop({ data: { shopId: offer.shop_id } });
      else await followShop({ data: { shopId: offer.shop_id } });
    } catch (err) {
      setFollowing(prev);
      toast.error(errorMessage(err, "Couldn't update follow."));
    } finally {
      setBusyFollow(false);
    }
  };

  const share = async () => {
    const url = window.location.href;
    const text = offer
      ? `${offer.item_name} — ${offer.shop_name} on MOVEBY Market`
      : "MOVEBY Market";
    if (navigator.share) {
      try {
        await navigator.share({ title: text, url });
      } catch {
        // user cancelled the share sheet — nothing to do
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied");
    } catch {
      toast.error("Couldn't copy the link");
    }
  };

  const navigateTo = () => {
    if (!offer) return;
    window.open(
      `https://www.google.com/maps/dir/?api=1&destination=${offer.latitude},${offer.longitude}`,
      "_blank",
    );
  };

  const photo = offer?.photo_url || offer?.shop_photo_url || undefined;
  // offer.category is auto-detected from the item name (recognizeItem) and is
  // always a product category like "grocery" or "food" — for a service shop's
  // offer whose name doesn't match any product keyword it silently defaults
  // to "food", which would otherwise outrank the shop's real service theme.
  // Check shop_category first so e.g. a blood-donation offer with no photo
  // keeps its fluorescent red theme instead of a random product color.
  const gradient = offer
    ? (getServiceCategoryBySlug(offer.shop_category)?.gradient ??
      getCategoryBySlug(offer.category ?? "")?.gradient ??
      "from-slate-400 to-slate-600")
    : "";
  const sectionLabel = offer
    ? (getServiceCategoryBySlug(offer.shop_category)?.label ??
      getCategoryBySlug(offer.category ?? "")?.label)
    : undefined;

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 bg-navy">
        <div className="mx-auto flex max-w-2xl items-center gap-3 px-5 py-3">
          <Link to="/" className="flex items-center gap-2">
            <DlvryLogo className="text-base" tone="light" />
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-5 pt-8 pb-shell">
        <Link
          to="/"
          className="market-tap inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Market
        </Link>

        {loading && (
          <div className="card-soft mt-4 p-8 text-center text-sm text-muted-foreground">
            Loading…
          </div>
        )}

        {!loading && notFound && (
          <div className="card-soft mt-4 p-8 text-center text-sm text-muted-foreground">
            This offer isn't available anymore.
          </div>
        )}

        {!loading && offer && (
          <div className="market-card-enter mt-4 overflow-hidden rounded-3xl bg-card shadow-sm">
            <div className="relative h-48 w-full overflow-hidden sm:h-64">
              {photo ? (
                <>
                  {/* Blurred, cropped copy fills the frame behind the real
                      photo, which is shown whole (object-contain) so nothing
                      gets cropped or stretched. */}
                  <img
                    src={photo}
                    alt=""
                    aria-hidden="true"
                    className="absolute inset-0 h-full w-full scale-110 object-cover opacity-50 blur-md"
                  />
                  <img src={photo} alt="" className="relative h-full w-full object-contain" />
                </>
              ) : (
                <div
                  className={`grid h-full w-full place-items-center bg-gradient-to-br ${gradient}`}
                >
                  <ImageOff className="h-10 w-10 text-white/70" />
                </div>
              )}
            </div>
            <div className="p-5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="flex items-center gap-1 text-sm font-bold text-muted-foreground">
                    <span className="truncate">{offer.shop_name}</span>
                    {offer.gst_verified_at && <VerifiedBadge className="h-3.5 w-3.5" />}
                  </p>
                  <h1 className="font-display mt-0.5 text-2xl text-foreground">
                    {offer.item_name}
                  </h1>
                  {offer.promo_note && (
                    <ul className="mt-1 space-y-0.5">
                      {offer.promo_note.split("\n").map((line) => (
                        <li key={line} className="text-lg font-extrabold text-foreground">
                          {line}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <button
                  type="button"
                  disabled={busyFollow}
                  aria-label={
                    following ? `Unfollow ${offer.shop_name}` : `Follow ${offer.shop_name}`
                  }
                  onClick={toggleFollow}
                  className={`market-tap inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                    following
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  <Bell className="h-3.5 w-3.5" fill={following ? "currentColor" : "none"} />
                  {following ? "Following" : "Follow"}
                </button>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="text-xl font-bold text-primary">
                  {fmtCurrency(offer.price, offer.currency)}
                  {offer.unit ? `/${offer.unit}` : ""}
                </span>
                {sectionLabel && (
                  <span className="inline-block rounded-full bg-accent px-2.5 py-1 text-[11px] font-bold text-muted-foreground">
                    {sectionLabel}
                  </span>
                )}
                <span className="inline-block rounded-full bg-accent px-2.5 py-1 text-[11px] font-bold text-muted-foreground">
                  {DURATION_LABEL[offer.duration]}
                </span>
              </div>

              <div className="mt-4 space-y-2 text-sm text-muted-foreground">
                {offer.distance_km != null && (
                  <p className="flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 shrink-0" /> {offer.distance_km.toFixed(1)} km away
                  </p>
                )}
                <p className="flex items-start gap-1.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0" /> {offer.address}
                </p>
                {offer.rating_count > 0 && (
                  <p className="flex items-center gap-1.5">
                    <Star className="h-4 w-4 shrink-0 fill-amber-400 text-amber-400" />
                    {offer.rating_avg.toFixed(1)} ({offer.rating_count} ratings)
                  </p>
                )}
                <p>
                  Posted {formatDistanceToNow(new Date(offer.posted_at), { addSuffix: true })} ·
                  Ends {formatDistanceToNow(new Date(offer.expires_at), { addSuffix: true })}
                </p>
              </div>

              {offer.description && (
                <div className="mt-4 rounded-2xl bg-accent p-4">
                  <p className="text-xs font-bold text-muted-foreground uppercase">About this</p>
                  <p className="mt-1 whitespace-pre-line text-sm text-foreground">
                    {offer.description}
                  </p>
                </div>
              )}

              <div className="mt-5 flex flex-wrap gap-2">
                {offer.shop_phone && (
                  <a
                    href={`tel:${offer.shop_phone}`}
                    className="market-tap inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground"
                  >
                    <Phone className="h-3.5 w-3.5" /> Call shop
                  </a>
                )}
                <button
                  type="button"
                  onClick={navigateTo}
                  className="market-tap inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold"
                >
                  <Navigation className="h-3.5 w-3.5" /> Directions
                </button>
                <button
                  type="button"
                  onClick={share}
                  className="market-tap inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold"
                >
                  <Share2 className="h-3.5 w-3.5" /> Share
                </button>
              </div>

              <Link
                to="/market/shop/$id"
                params={{ id: offer.shop_id }}
                className="market-tap mt-3 flex items-center justify-center gap-1.5 rounded-full bg-accent px-4 py-2.5 text-xs font-semibold text-foreground"
              >
                <Store className="h-3.5 w-3.5" /> View {offer.shop_name}&apos;s shop & other offers
              </Link>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
