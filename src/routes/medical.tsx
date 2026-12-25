import { pageHead } from "@/lib/metadata";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { DlvryLogo } from "@/components/brand/logo";
import { useAuth } from "@/lib/auth";
import { useLiveLocation, getPositionOnce } from "@/lib/geo";
import {
  createMedicalListing,
  deleteMedicalListing,
  listMyMedicalListings,
  listNearbyMedicalListings,
} from "@/lib/medical.functions";
import { nearbyServiceOffers } from "@/lib/offers.functions";
import { OfferCard, type Offer } from "@/components/market/offer-card";
import { errorMessage } from "@/lib/utils";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ReportButton } from "@/components/market/report-button";
import { VerifiedPhoneField } from "@/components/account/verified-phone-field";
import { ArrowLeft, Clock, Hospital, MapPin, Phone, Pill, Trash2 } from "lucide-react";

export const Route = createFileRoute("/medical")({
  head: () =>
    pageHead(
      "Pharmacies & hospitals",
      "Find a pharmacy or hospital nearby, or list your own so people can call you directly.",
      "/medical",
    ),
  component: MedicalPage,
});

type FacilityType = "pharmacy" | "hospital";

interface MedicalListingEntry {
  id: string;
  facility_type: FacilityType;
  full_name: string;
  phone: string;
  working_hours: string | null;
  distance_km: number;
}

interface MyMedicalListing {
  id: string;
  facility_type: FacilityType;
  full_name: string;
}

const RADIUS_MAX = 15;

function MedicalPage() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const loc = useLiveLocation(false);
  const [radiusKm, setRadiusKm] = useState(10);
  const [filter, setFilter] = useState<"all" | FacilityType>("all");
  const [entries, setEntries] = useState<MedicalListingEntry[]>([]);
  const [loadingEntries, setLoadingEntries] = useState(false);
  const [myEntries, setMyEntries] = useState<MyMedicalListing[]>([]);
  const [clinicOffers, setClinicOffers] = useState<Offer[]>([]);
  const [following, setFollowing] = useState<Set<string>>(new Set());
  const [formOpen, setFormOpen] = useState(false);
  const coordsRef = useRef<{ lat: number; lng: number } | null>(null);
  if (loc.status === "granted" && loc.coords) coordsRef.current = loc.coords;

  const loadMine = () => {
    if (!user) return;
    void listMyMedicalListings()
      .then((rows) => setMyEntries(rows as unknown as MyMedicalListing[]))
      .catch(() => {});
  };

  useEffect(loadMine, [user]);

  useEffect(() => {
    if (loc.status !== "granted" || !loc.coords) return;
    const c = loc.coords;
    setLoadingEntries(true);
    listNearbyMedicalListings({ data: { lat: c.lat, lng: c.lng, radiusKm } })
      .then((rows) => setEntries(rows as unknown as MedicalListingEntry[]))
      .catch((err) => toast.error(errorMessage(err, "Couldn't load nearby listings.")))
      .finally(() => setLoadingEntries(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loc.status, loc.coords?.lat, loc.coords?.lng, radiusKm]);

  // Clinics post ads (service offers), not pharmacy/hospital-style listings —
  // shown here as a separate ad window below the call board.
  useEffect(() => {
    if (loc.status !== "granted" || !loc.coords) return;
    const c = loc.coords;
    nearbyServiceOffers({ data: { lat: c.lat, lng: c.lng, radiusKm: Math.min(radiusKm, 10) } })
      .then((rows) =>
        setClinicOffers((rows as unknown as Offer[]).filter((o) => o.shop_category === "clinic")),
      )
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loc.status, loc.coords?.lat, loc.coords?.lng]);

  const toggleFollow = async (shopId: string) => {
    if (!user) {
      toast("Sign in to follow a shop", {
        description: "You'll get notified when they post a new offer.",
      });
      return;
    }
    const { followShop, unfollowShop } = await import("@/lib/offers.functions");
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

  const openForm = () => {
    if (!user) {
      toast("Sign in first", { description: "So people can be sure it's really you." });
      return;
    }
    if (!profile?.phone_verified_at) {
      navigate({ to: "/verify-contact", search: { redirect: "/medical" } });
      return;
    }
    if (myEntries.length > 0) {
      toast("You already have a listing", {
        description: "Remove it below before adding another.",
      });
      return;
    }
    setFormOpen(true);
  };

  const removeEntry = async (id: string) => {
    setMyEntries((prev) => prev.filter((e) => e.id !== id));
    try {
      await deleteMedicalListing({ data: { id } });
      toast.success("Listing removed");
    } catch (err) {
      loadMine();
      toast.error(errorMessage(err, "Couldn't remove listing"));
    }
  };

  const visible = entries.filter((e) => filter === "all" || e.facility_type === filter);

  return (
    <div className="min-h-screen bg-gradient-to-b from-teal-600 via-teal-700 to-cyan-900 pb-shell">
      <header className="sticky top-0 z-40 bg-navy">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-5 py-3">
          <Link to="/" className="flex items-center gap-2">
            <DlvryLogo className="text-base" tone="light" />
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 pt-8">
        <Link
          to="/"
          className="market-tap inline-flex items-center gap-1.5 text-xs font-semibold text-white/80 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back home
        </Link>

        <div className="market-card-enter relative mt-4 overflow-hidden rounded-3xl bg-white p-7 text-teal-700 shadow-[0_0_50px_-10px_rgba(0,0,0,0.35)]">
          <div className="absolute -right-6 -top-6 h-32 w-32 rounded-full bg-teal-500/10 blur-2xl" />
          <div className="absolute -bottom-8 -left-4 h-28 w-28 rounded-full bg-teal-500/10 blur-2xl" />
          <div className="relative">
            <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-teal-600/80">
              <Hospital className="h-4 w-4" />
              Pharmacies &amp; hospitals
            </div>
            <h1 className="font-display mt-2 text-2xl text-teal-700 sm:text-3xl">
              Need one nearby? Find it fast.
            </h1>
            <p className="mt-3 text-sm font-medium text-teal-700/80">
              Run a pharmacy or hospital? List it so people can call you directly.
            </p>
            <div className="mt-5">
              <Button
                onClick={openForm}
                className="h-11 rounded-full bg-teal-600 px-5 text-sm font-bold text-white hover:bg-teal-700"
              >
                <Hospital className="mr-1.5 h-4 w-4" /> List your facility
              </Button>
            </div>
          </div>
        </div>

        {user && myEntries.length > 0 && (
          <div className="mt-5 space-y-2">
            {myEntries.map((e) => (
              <div
                key={e.id}
                className="card-soft flex items-center justify-between gap-3 bg-white p-3.5 text-sm text-teal-700"
              >
                <span>
                  Your listing · <strong>{e.full_name}</strong> ·{" "}
                  {e.facility_type === "pharmacy" ? "Pharmacy" : "Hospital"}
                </span>
                <button
                  type="button"
                  onClick={() => removeEntry(e.id)}
                  className="market-tap inline-flex items-center gap-1 text-xs font-medium text-teal-500/70 hover:text-teal-700"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remove
                </button>
              </div>
            ))}
          </div>
        )}

        <section className="py-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg text-white">Nearby</h2>
            <span className="text-xs font-semibold text-white/80">within {radiusKm} km</span>
          </div>
          <Slider
            value={[radiusKm]}
            onValueChange={([v]) => setRadiusKm(v)}
            min={1}
            max={RADIUS_MAX}
            step={1}
            className="mt-3 [--primary:#99f6e4]"
          />

          <div className="hscroll mt-4 -mx-1 px-1 pb-1">
            {(["all", "pharmacy", "hospital"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`market-tap shrink-0 rounded-full px-4 py-1.5 text-xs font-bold capitalize ${
                  filter === f ? "bg-white text-teal-700" : "bg-white/15 text-white/80"
                }`}
              >
                {f === "all" ? "All" : f === "pharmacy" ? "Pharmacies" : "Hospitals"}
              </button>
            ))}
          </div>

          <div className="mt-4">
            {loc.status !== "granted" && (
              <div className="card-soft flex items-center gap-3 bg-white p-5">
                <MapPin className="h-5 w-5 shrink-0 text-teal-500/70" />
                <div className="text-sm">
                  <p className="font-medium text-teal-700">
                    {loc.status === "loading" || loc.status === "searching"
                      ? "Finding your location…"
                      : "Turn on location to see who's nearby"}
                  </p>
                  {loc.status !== "loading" && loc.status !== "searching" && (
                    <button
                      type="button"
                      onClick={loc.retry}
                      className="mt-1 text-xs font-medium text-teal-600 underline"
                    >
                      Try again
                    </button>
                  )}
                </div>
              </div>
            )}

            {loc.status === "granted" && !loadingEntries && visible.length === 0 && (
              <div className="card-soft bg-white p-8 text-center text-sm text-teal-700/70">
                Nobody listed within {radiusKm} km yet — try widening the range, or be the first.
              </div>
            )}

            {loc.status === "granted" && visible.length > 0 && (
              <div className="space-y-3">
                {visible.map((e) => (
                  <MedicalListingCard key={e.id} entry={e} />
                ))}
              </div>
            )}
          </div>
        </section>

        {clinicOffers.length > 0 && (
          <section className="pb-6">
            <h2 className="font-display mb-3 text-lg text-white">Clinics near you</h2>
            <div className="hscroll -mx-5 px-5 pb-2">
              {clinicOffers.map((o, i) => (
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

        <p className="pb-2 text-center text-[11px] leading-relaxed text-white/70">
          Listings are shared directly between people — MOVEBY doesn't verify facilities, licences,
          or identity. Always confirm directly before you visit.
        </p>
      </main>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>List your facility</DialogTitle>
          </DialogHeader>
          <MedicalListingForm
            onDone={() => {
              setFormOpen(false);
              loadMine();
              if (coordsRef.current) {
                const c = coordsRef.current;
                setLoadingEntries(true);
                listNearbyMedicalListings({ data: { lat: c.lat, lng: c.lng, radiusKm } })
                  .then((rows) => setEntries(rows as unknown as MedicalListingEntry[]))
                  .catch(() => {})
                  .finally(() => setLoadingEntries(false));
              }
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}

function MedicalListingCard({ entry }: { entry: MedicalListingEntry }) {
  const isPharmacy = entry.facility_type === "pharmacy";
  return (
    <div className="card-soft flex items-start gap-3 bg-white p-4">
      <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-teal-500 to-cyan-700 text-white">
        {isPharmacy ? <Pill className="h-5 w-5" /> : <Hospital className="h-5 w-5" />}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate text-sm font-bold text-teal-700">{entry.full_name}</p>
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
              isPharmacy ? "bg-teal-100 text-teal-700" : "bg-slate-200 text-slate-700"
            }`}
          >
            {isPharmacy ? "Pharmacy" : "Hospital"}
          </span>
          <ReportButton
            listingType="medical"
            listingId={entry.id}
            className="ml-auto text-teal-700"
          />
        </div>
        <p className="mt-1 text-xs text-teal-700/60">{entry.distance_km.toFixed(1)} km away</p>
        {entry.working_hours && (
          <p className="mt-0.5 flex items-center gap-1 text-xs text-teal-700/60">
            <Clock className="h-3 w-3 shrink-0" /> {entry.working_hours}
          </p>
        )}
      </div>
      <a
        href={`tel:${entry.phone}`}
        className="market-tap grid h-10 w-10 shrink-0 place-items-center rounded-full bg-teal-600 text-white"
        aria-label={`Call ${entry.full_name}`}
      >
        <Phone className="h-4 w-4" />
      </a>
    </div>
  );
}

function MedicalListingForm({ onDone }: { onDone: () => void }) {
  const { profile } = useAuth();
  const verifiedPhone = (profile?.phone as string) ?? "";
  const [facilityType, setFacilityType] = useState<FacilityType>("pharmacy");
  const [fullName, setFullName] = useState("");
  const [workingHours, setWorkingHours] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return toast.error("Name is required");
    setBusy(true);
    try {
      const pos = await getPositionOnce();
      await createMedicalListing({
        data: {
          facility_type: facilityType,
          full_name: fullName.trim(),
          working_hours: workingHours.trim() || undefined,
          lat: pos.lat,
          lng: pos.lng,
        },
      });
      toast.success("You're listed — people nearby can now call you");
      onDone();
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't save this"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <Label className="text-sm font-medium">Facility type</Label>
        <div className="mt-1.5 flex gap-2">
          {(["pharmacy", "hospital"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setFacilityType(t)}
              className={`market-tap flex-1 rounded-full py-2 text-sm font-semibold capitalize ${
                facilityType === t ? "bg-teal-600 text-white" : "bg-muted text-muted-foreground"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div>
        <Label className="text-sm font-medium">Name</Label>
        <Input
          className="mt-1.5"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder={facilityType === "pharmacy" ? "Pharmacy name" : "Hospital name"}
          required
        />
      </div>
      <VerifiedPhoneField phone={verifiedPhone} label="Phone number" />
      <div>
        <Label className="text-sm font-medium">Working hours (optional)</Label>
        <Input
          className="mt-1.5"
          value={workingHours}
          onChange={(e) => setWorkingHours(e.target.value)}
          placeholder="e.g. 8 AM – 10 PM, or 24 hours"
          maxLength={60}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        Only list a phone number that's really yours — listings can be reported and are taken down
        automatically once a few people flag one.
      </p>
      <Button type="submit" disabled={busy} className="h-12 w-full rounded-full font-bold">
        {busy ? "Saving…" : "List my facility"}
      </Button>
    </form>
  );
}
