import { pageHead } from "@/lib/metadata";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { DlvryLogo } from "@/components/brand/logo";
import { useAuth } from "@/lib/auth";
import { useLiveLocation, getPositionOnce } from "@/lib/geo";
import {
  createRideDriver,
  deleteRideDriver,
  listMyRideDrivers,
  listNearbyRideDrivers,
} from "@/lib/rides.functions";
import { subtypesFor, subtypeBySlug, type VehicleType } from "@/lib/vehicle-types";
import { errorMessage } from "@/lib/utils";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ReportButton } from "@/components/market/report-button";
import { VerifiedPhoneField } from "@/components/account/verified-phone-field";
import { ArrowLeft, Car, Clock, MapPin, Phone, Trash2, Check } from "lucide-react";

export const Route = createFileRoute("/taxi")({
  head: () =>
    pageHead(
      "Rickshaws & taxis",
      "Find a rickshaw or taxi nearby, or list your own vehicle so customers can call you directly.",
      "/taxi",
    ),
  component: TaxiPage,
});

interface RideDriverEntry {
  id: string;
  vehicle_type: VehicleType;
  vehicle_subtype: string;
  vehicle_number: string;
  full_name: string;
  phone: string;
  working_hours: string | null;
  distance_km: number;
}

interface MyRideDriver {
  id: string;
  vehicle_type: VehicleType;
  vehicle_subtype: string;
  vehicle_number: string;
}

// A rickshaw only ever makes sense for a short local hop; a taxi covers
// much more ground. "All" uses the wider of the two so nothing nearby gets
// hidden just because a rickshaw happens to be further than 5 km away.
const MAX_RADIUS_FOR: Record<"all" | VehicleType, number> = {
  all: 25,
  rickshaw: 5,
  taxi: 25,
};

function TaxiPage() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const loc = useLiveLocation(false);
  const [radiusKm, setRadiusKm] = useState(5);
  const [filter, setFilter] = useState<"all" | VehicleType>("all");
  const maxRadius = MAX_RADIUS_FOR[filter];
  const [entries, setEntries] = useState<RideDriverEntry[]>([]);
  const [loadingEntries, setLoadingEntries] = useState(false);
  const [myEntries, setMyEntries] = useState<MyRideDriver[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const coordsRef = useRef<{ lat: number; lng: number } | null>(null);
  if (loc.status === "granted" && loc.coords) coordsRef.current = loc.coords;

  const loadMine = () => {
    if (!user) return;
    void listMyRideDrivers()
      .then((rows) => setMyEntries(rows as unknown as MyRideDriver[]))
      .catch(() => {});
  };

  useEffect(loadMine, [user]);

  useEffect(() => {
    if (loc.status !== "granted" || !loc.coords) return;
    const c = loc.coords;
    setLoadingEntries(true);
    listNearbyRideDrivers({ data: { lat: c.lat, lng: c.lng, radiusKm } })
      .then((rows) => setEntries(rows as unknown as RideDriverEntry[]))
      .catch((err) => toast.error(errorMessage(err, "Couldn't load nearby listings.")))
      .finally(() => setLoadingEntries(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loc.status, loc.coords?.lat, loc.coords?.lng, radiusKm]);

  const openForm = () => {
    if (!user) {
      toast("Sign in first", { description: "So customers can be sure it's really you." });
      return;
    }
    if (!profile?.phone_verified_at) {
      navigate({ to: "/verify-contact", search: { redirect: "/taxi" } });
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
      await deleteRideDriver({ data: { id } });
      toast.success("Listing removed");
    } catch (err) {
      loadMine();
      toast.error(errorMessage(err, "Couldn't remove listing"));
    }
  };

  const visible = entries.filter((e) => filter === "all" || e.vehicle_type === filter);

  return (
    <div className="min-h-screen bg-gradient-to-b from-amber-500 via-amber-600 to-orange-700 pb-shell">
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

        <div className="market-card-enter relative mt-4 overflow-hidden rounded-3xl bg-white p-7 text-amber-700 shadow-[0_0_50px_-10px_rgba(0,0,0,0.35)]">
          <div className="absolute -right-6 -top-6 h-32 w-32 rounded-full bg-amber-500/10 blur-2xl" />
          <div className="absolute -bottom-8 -left-4 h-28 w-28 rounded-full bg-amber-500/10 blur-2xl" />
          <div className="relative">
            <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-amber-600/80">
              <Car className="h-4 w-4" />
              Rickshaws &amp; taxis
            </div>
            <h1 className="font-display mt-2 text-2xl text-amber-700 sm:text-3xl">
              Need a ride? Find one nearby.
            </h1>
            <p className="mt-3 text-sm font-medium text-amber-700/80">
              Drive a rickshaw or taxi? List your vehicle so customers can call you directly.
            </p>
            <div className="mt-5">
              <Button
                onClick={openForm}
                className="h-11 rounded-full bg-amber-600 px-5 text-sm font-bold text-white hover:bg-amber-700"
              >
                <Car className="mr-1.5 h-4 w-4" /> Sign up as a driver
              </Button>
            </div>
          </div>
        </div>

        {user && myEntries.length > 0 && (
          <div className="mt-5 space-y-2">
            {myEntries.map((e) => {
              const subtype = subtypeBySlug(e.vehicle_subtype);
              return (
                <div
                  key={e.id}
                  className="card-soft flex items-center justify-between gap-3 bg-white p-3.5 text-sm text-amber-700"
                >
                  <span>
                    Your listing · <strong>{subtype?.label ?? e.vehicle_subtype}</strong> ·{" "}
                    {e.vehicle_number}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeEntry(e.id)}
                    className="market-tap inline-flex items-center gap-1 text-xs font-medium text-amber-500/70 hover:text-amber-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Remove
                  </button>
                </div>
              );
            })}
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
            max={maxRadius}
            step={1}
            className="mt-3 [--primary:#fde68a]"
          />

          <div className="hscroll mt-4 -mx-1 px-1 pb-1">
            {(["all", "rickshaw", "taxi"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => {
                  setFilter(f);
                  setRadiusKm((prev) => Math.min(prev, MAX_RADIUS_FOR[f]));
                }}
                className={`market-tap shrink-0 rounded-full px-4 py-1.5 text-xs font-bold capitalize ${
                  filter === f ? "bg-white text-amber-700" : "bg-white/15 text-white/80"
                }`}
              >
                {f === "all" ? "All" : f === "rickshaw" ? "Rickshaws" : "Taxis"}
              </button>
            ))}
          </div>

          <div className="mt-4">
            {loc.status !== "granted" && (
              <div className="card-soft flex items-center gap-3 bg-white p-5">
                <MapPin className="h-5 w-5 shrink-0 text-amber-500/70" />
                <div className="text-sm">
                  <p className="font-medium text-amber-700">
                    {loc.status === "loading" || loc.status === "searching"
                      ? "Finding your location…"
                      : "Turn on location to see who's nearby"}
                  </p>
                  {loc.status !== "loading" && loc.status !== "searching" && (
                    <button
                      type="button"
                      onClick={loc.retry}
                      className="mt-1 text-xs font-medium text-amber-600 underline"
                    >
                      Try again
                    </button>
                  )}
                </div>
              </div>
            )}

            {loc.status === "granted" && !loadingEntries && visible.length === 0 && (
              <div className="card-soft bg-white p-8 text-center text-sm text-amber-700/70">
                Nobody listed within {radiusKm} km yet — try widening the range, or be the first.
              </div>
            )}

            {loc.status === "granted" && visible.length > 0 && (
              <div className="space-y-3">
                {visible.map((e) => (
                  <RideDriverCard key={e.id} entry={e} />
                ))}
              </div>
            )}
          </div>
        </section>

        <p className="pb-2 text-center text-[11px] leading-relaxed text-white/70">
          Listings are shared directly between people — MOVEBY doesn't verify vehicles, licences, or
          identity. Always confirm the vehicle and fare directly with the driver.
        </p>
      </main>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>List your vehicle</DialogTitle>
          </DialogHeader>
          <RideDriverForm
            onDone={() => {
              setFormOpen(false);
              loadMine();
              if (coordsRef.current) {
                const c = coordsRef.current;
                setLoadingEntries(true);
                listNearbyRideDrivers({ data: { lat: c.lat, lng: c.lng, radiusKm } })
                  .then((rows) => setEntries(rows as unknown as RideDriverEntry[]))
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

function RideDriverCard({ entry }: { entry: RideDriverEntry }) {
  const subtype = subtypeBySlug(entry.vehicle_subtype);
  const isRickshaw = entry.vehicle_type === "rickshaw";
  return (
    <div className="card-soft flex items-start gap-3 bg-white p-4">
      <div
        className={`grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-2xl text-white ${
          subtype?.image
            ? "bg-amber-50"
            : `bg-gradient-to-br ${subtype ? `${subtype.swatchFrom} ${subtype.swatchTo}` : "from-amber-500 to-orange-600"}`
        }`}
      >
        {subtype?.image ? (
          <img src={subtype.image} alt="" className="h-full w-full object-contain p-0.5" />
        ) : (
          <Car className="h-5 w-5" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate text-sm font-bold text-amber-700">{entry.full_name}</p>
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
              isRickshaw ? "bg-amber-100 text-amber-700" : "bg-slate-200 text-slate-700"
            }`}
          >
            {isRickshaw ? "Rickshaw" : "Taxi"}
          </span>
          <ReportButton
            listingType="ride"
            listingId={entry.id}
            className="ml-auto text-amber-700"
          />
        </div>
        <p className="truncate text-xs text-amber-700/60">
          {subtype?.label ?? entry.vehicle_subtype} · {entry.vehicle_number}
        </p>
        <p className="mt-1 text-xs text-amber-700/60">{entry.distance_km.toFixed(1)} km away</p>
        {entry.working_hours && (
          <p className="mt-0.5 flex items-center gap-1 text-xs text-amber-700/60">
            <Clock className="h-3 w-3 shrink-0" /> {entry.working_hours}
          </p>
        )}
      </div>
      <a
        href={`tel:${entry.phone}`}
        className="market-tap grid h-10 w-10 shrink-0 place-items-center rounded-full bg-amber-600 text-white"
        aria-label={`Call ${entry.full_name}`}
      >
        <Phone className="h-4 w-4" />
      </a>
    </div>
  );
}

function RideDriverForm({ onDone }: { onDone: () => void }) {
  const { profile } = useAuth();
  const verifiedPhone = (profile?.phone as string) ?? "";
  const [vehicleType, setVehicleType] = useState<VehicleType>("rickshaw");
  const [subtype, setSubtype] = useState<string | null>(null);
  const [fullName, setFullName] = useState("");
  const [vehicleNumber, setVehicleNumber] = useState("");
  const [workingHours, setWorkingHours] = useState("");
  const [busy, setBusy] = useState(false);

  const options = subtypesFor(vehicleType);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subtype) return toast.error("Pick your vehicle's look first");
    if (!fullName.trim() || !vehicleNumber.trim())
      return toast.error("Name and vehicle number are required");
    setBusy(true);
    try {
      const pos = await getPositionOnce();
      await createRideDriver({
        data: {
          vehicle_type: vehicleType,
          vehicle_subtype: subtype,
          vehicle_number: vehicleNumber.trim(),
          full_name: fullName.trim(),
          working_hours: workingHours.trim() || undefined,
          lat: pos.lat,
          lng: pos.lng,
        },
      });
      toast.success("You're listed — customers nearby can now call you");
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
        <Label className="text-sm font-medium">Vehicle type</Label>
        <div className="mt-1.5 flex gap-2">
          {(["rickshaw", "taxi"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setVehicleType(t);
                setSubtype(null);
              }}
              className={`market-tap flex-1 rounded-full py-2 text-sm font-semibold capitalize ${
                vehicleType === t ? "bg-amber-600 text-white" : "bg-muted text-muted-foreground"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div>
        <Label className="text-sm font-medium">What does your vehicle look like?</Label>
        <div className="mt-1.5 grid grid-cols-3 gap-2">
          {options.map((v) => (
            <button
              key={v.slug}
              type="button"
              onClick={() => setSubtype(v.slug)}
              className={`market-tap relative flex flex-col items-center gap-1 rounded-xl border p-2 text-center ${
                subtype === v.slug ? "border-amber-600 bg-amber-50" : "border-border bg-card"
              }`}
            >
              {subtype === v.slug && (
                <span className="absolute right-1 top-1 grid h-4 w-4 place-items-center rounded-full bg-amber-600 text-white">
                  <Check className="h-2.5 w-2.5" />
                </span>
              )}
              <div
                className={`grid h-12 w-12 place-items-center overflow-hidden rounded-lg text-white ${
                  v.image ? "bg-amber-50" : `bg-gradient-to-br ${v.swatchFrom} ${v.swatchTo}`
                }`}
              >
                {v.image ? (
                  <img src={v.image} alt="" className="h-full w-full object-contain p-0.5" />
                ) : (
                  <Car className="h-5 w-5" />
                )}
              </div>
              <span className="text-[10px] font-medium leading-tight text-foreground">
                {v.label}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div>
        <Label className="text-sm font-medium">Your name</Label>
        <Input
          className="mt-1.5"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Full name"
          required
        />
      </div>
      <VerifiedPhoneField phone={verifiedPhone} label="Phone number" />
      <div>
        <Label className="text-sm font-medium">Vehicle number</Label>
        <Input
          className="mt-1.5"
          value={vehicleNumber}
          onChange={(e) => setVehicleNumber(e.target.value.toUpperCase())}
          placeholder="KL 11 AB 1234"
          maxLength={20}
          required
        />
      </div>
      <div>
        <Label className="text-sm font-medium">Working hours (optional)</Label>
        <Input
          className="mt-1.5"
          value={workingHours}
          onChange={(e) => setWorkingHours(e.target.value)}
          placeholder="e.g. 7 AM – 10 PM"
          maxLength={60}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        Only list a phone number that's really yours — listings can be reported and are taken down
        automatically once a few people flag one.
      </p>
      <Button type="submit" disabled={busy} className="h-12 w-full rounded-full font-bold">
        {busy ? "Saving…" : "List my vehicle"}
      </Button>
    </form>
  );
}
