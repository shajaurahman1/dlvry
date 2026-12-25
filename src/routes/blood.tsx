import { pageHead } from "@/lib/metadata";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { DlvryLogo } from "@/components/brand/logo";
import { useAuth } from "@/lib/auth";
import { useLiveLocation, getPositionOnce } from "@/lib/geo";
import {
  BLOOD_GROUPS,
  createBloodEntry,
  deleteBloodEntry,
  listMyBloodEntries,
  listNearbyBlood,
} from "@/lib/blood.functions";
import { errorMessage } from "@/lib/utils";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ReportButton } from "@/components/market/report-button";
import { VerifiedPhoneField } from "@/components/account/verified-phone-field";
import { ArrowLeft, Droplet, MapPin, Phone, Trash2, HeartHandshake, Siren } from "lucide-react";

export const Route = createFileRoute("/blood")({
  head: () =>
    pageHead(
      "Blood donation",
      "Find blood donors near you, or list your own blood group to help someone else — no middleman, just a call.",
      "/blood",
    ),
  component: BloodPage,
});

const QUOTES = [
  "A single pint of blood can save up to three lives.",
  "The blood you give is a gift of life — there's no substitute for it.",
  "Be the reason a stranger gets a second chance.",
  "You don't have to be a doctor to save a life. Just willing.",
];

type BloodGroup = (typeof BLOOD_GROUPS)[number];

interface BloodEntry {
  id: string;
  kind: "donor" | "request";
  blood_group: string;
  full_name: string;
  phone: string;
  hospital_name: string | null;
  notes: string | null;
  distance_km: number;
  created_at: string;
}

interface MyBloodEntry {
  id: string;
  kind: "donor" | "request";
  blood_group: string;
}

function BloodPage() {
  const { user, profile, phoneVerificationEnabled } = useAuth();
  const navigate = useNavigate();
  const loc = useLiveLocation(false);
  const [radiusKm, setRadiusKm] = useState(25);
  const [filter, setFilter] = useState<"all" | "donor" | "request">("all");
  const [entries, setEntries] = useState<BloodEntry[]>([]);
  const [loadingEntries, setLoadingEntries] = useState(false);
  const [myEntries, setMyEntries] = useState<MyBloodEntry[]>([]);
  const [formKind, setFormKind] = useState<"donor" | "request" | null>(null);
  const [quoteIndex, setQuoteIndex] = useState(0);
  const coordsRef = useRef<{ lat: number; lng: number } | null>(null);
  if (loc.status === "granted" && loc.coords) coordsRef.current = loc.coords;

  useEffect(() => {
    const t = setInterval(() => setQuoteIndex((i) => (i + 1) % QUOTES.length), 4500);
    return () => clearInterval(t);
  }, []);

  const loadMine = () => {
    if (!user) return;
    void listMyBloodEntries()
      .then((rows) => setMyEntries(rows as unknown as MyBloodEntry[]))
      .catch(() => {});
  };

  useEffect(loadMine, [user]);

  useEffect(() => {
    if (loc.status !== "granted" || !loc.coords) return;
    const c = loc.coords;
    setLoadingEntries(true);
    listNearbyBlood({ data: { lat: c.lat, lng: c.lng, radiusKm } })
      .then((rows) => setEntries(rows as unknown as BloodEntry[]))
      .catch((err) => toast.error(errorMessage(err, "Couldn't load nearby listings.")))
      .finally(() => setLoadingEntries(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loc.status, loc.coords?.lat, loc.coords?.lng, radiusKm]);

  const openForm = (kind: "donor" | "request") => {
    if (!user) {
      toast("Sign in first", { description: "So the other person can be sure it's really you." });
      return;
    }
    if (phoneVerificationEnabled && !profile?.phone_verified_at) {
      navigate({ to: "/verify-contact", search: { redirect: "/blood" } });
      return;
    }
    setFormKind(kind);
  };

  const removeEntry = async (id: string) => {
    setMyEntries((prev) => prev.filter((e) => e.id !== id));
    try {
      await deleteBloodEntry({ data: { id } });
      toast.success("Listing removed");
    } catch (err) {
      loadMine();
      toast.error(errorMessage(err, "Couldn't remove listing"));
    }
  };

  const visible = entries.filter((e) => filter === "all" || e.kind === filter);

  return (
    <div className="min-h-screen bg-gradient-to-b from-red-600 via-rose-600 to-red-700 pb-shell">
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

        <div className="market-card-enter relative mt-4 overflow-hidden rounded-3xl bg-white p-7 text-red-700 shadow-[0_0_50px_-10px_rgba(0,0,0,0.35)]">
          <div className="absolute -right-6 -top-6 h-32 w-32 rounded-full bg-red-500/10 blur-2xl" />
          <div className="absolute -bottom-8 -left-4 h-28 w-28 rounded-full bg-red-500/10 blur-2xl" />
          <div className="relative">
            <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-red-600/80">
              <Droplet className="h-4 w-4 animate-pulse" fill="currentColor" />
              Blood donation
            </div>
            <h1 className="font-display mt-2 text-2xl text-red-700 sm:text-3xl">
              Someone nearby needs you.
            </h1>
            <p className="mt-3 min-h-10 text-sm font-medium italic text-red-700/80 transition-opacity">
              "{QUOTES[quoteIndex]}"
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <Button
                onClick={() => openForm("donor")}
                className="h-11 rounded-full bg-red-600 px-5 text-sm font-bold text-white hover:bg-red-700"
              >
                <HeartHandshake className="mr-1.5 h-4 w-4" /> I'll donate
              </Button>
              <Button
                onClick={() => openForm("request")}
                variant="outline"
                className="h-11 rounded-full border-red-600/40 bg-red-50 px-5 text-sm font-bold text-red-700 hover:bg-red-100"
              >
                <Siren className="mr-1.5 h-4 w-4" /> Need blood
              </Button>
            </div>
          </div>
        </div>

        {user && myEntries.length > 0 && (
          <div className="mt-5 space-y-2">
            {myEntries.map((e) => (
              <div
                key={e.id}
                className="card-soft flex items-center justify-between gap-3 bg-white p-3.5 text-sm text-red-700"
              >
                <span>
                  Your {e.kind === "donor" ? "donor listing" : "request"} ·{" "}
                  <strong>{e.blood_group}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => removeEntry(e.id)}
                  className="market-tap inline-flex items-center gap-1 text-xs font-medium text-red-500/70 hover:text-red-700"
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
            min={10}
            max={60}
            step={5}
            className="mt-3 [--primary:#fecaca]"
          />

          <div className="hscroll mt-4 -mx-1 px-1 pb-1">
            {(["all", "donor", "request"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`market-tap shrink-0 rounded-full px-4 py-1.5 text-xs font-bold capitalize ${
                  filter === f ? "bg-white text-red-700" : "bg-white/15 text-white/80"
                }`}
              >
                {f === "all" ? "All" : f === "donor" ? "Donors" : "Requests"}
              </button>
            ))}
          </div>

          <div className="mt-4">
            {loc.status !== "granted" && (
              <div className="card-soft flex items-center gap-3 bg-white p-5">
                <MapPin className="h-5 w-5 shrink-0 text-red-500/70" />
                <div className="text-sm">
                  <p className="font-medium text-red-700">
                    {loc.status === "loading" || loc.status === "searching"
                      ? "Finding your location…"
                      : "Turn on location to see who's nearby"}
                  </p>
                  {loc.status !== "loading" && loc.status !== "searching" && (
                    <button
                      type="button"
                      onClick={loc.retry}
                      className="mt-1 text-xs font-medium text-red-600 underline"
                    >
                      Try again
                    </button>
                  )}
                </div>
              </div>
            )}

            {loc.status === "granted" && !loadingEntries && visible.length === 0 && (
              <div className="card-soft bg-white p-8 text-center text-sm text-red-700/70">
                Nobody listed within {radiusKm} km yet — try widening the range, or be the first.
              </div>
            )}

            {loc.status === "granted" && visible.length > 0 && (
              <div className="space-y-3">
                {visible.map((e) => (
                  <BloodEntryCard key={e.id} entry={e} />
                ))}
              </div>
            )}
          </div>
        </section>

        <p className="pb-2 text-center text-[11px] leading-relaxed text-white/70">
          Listings are shared directly between people — MOVEBY doesn't verify blood groups,
          eligibility, or identity. Always confirm with the hospital or a medical professional.
        </p>
      </main>

      <Dialog open={formKind !== null} onOpenChange={(open) => !open && setFormKind(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {formKind === "donor" ? "List yourself as a donor" : "Post a blood request"}
            </DialogTitle>
          </DialogHeader>
          {formKind && (
            <BloodEntryForm
              kind={formKind}
              onDone={() => {
                setFormKind(null);
                loadMine();
                if (coordsRef.current) {
                  const c = coordsRef.current;
                  setLoadingEntries(true);
                  listNearbyBlood({ data: { lat: c.lat, lng: c.lng, radiusKm } })
                    .then((rows) => setEntries(rows as unknown as BloodEntry[]))
                    .catch(() => {})
                    .finally(() => setLoadingEntries(false));
                }
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function BloodEntryCard({ entry }: { entry: BloodEntry }) {
  const isDonor = entry.kind === "donor";
  return (
    <div className="card-soft flex items-start gap-3 bg-white p-4">
      <div
        className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-sm font-black text-white ${
          isDonor
            ? "bg-gradient-to-br from-red-600 to-rose-700"
            : "bg-gradient-to-br from-slate-700 to-slate-900"
        }`}
      >
        {entry.blood_group}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate text-sm font-bold text-red-700">{entry.full_name}</p>
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
              isDonor ? "bg-red-100 text-red-600" : "bg-slate-200 text-slate-700"
            }`}
          >
            {isDonor ? "Donor" : "Needed"}
          </span>
          <ReportButton listingType="blood" listingId={entry.id} className="ml-auto text-red-700" />
        </div>
        {entry.hospital_name && (
          <p className="truncate text-xs text-red-700/60">{entry.hospital_name}</p>
        )}
        {entry.notes && <p className="mt-0.5 truncate text-xs text-red-700/60">{entry.notes}</p>}
        <p className="mt-1 text-xs text-red-700/60">{entry.distance_km.toFixed(1)} km away</p>
      </div>
      <a
        href={`tel:${entry.phone}`}
        className="market-tap grid h-10 w-10 shrink-0 place-items-center rounded-full bg-red-600 text-white"
        aria-label={`Call ${entry.full_name}`}
      >
        <Phone className="h-4 w-4" />
      </a>
    </div>
  );
}

function BloodEntryForm({ kind, onDone }: { kind: "donor" | "request"; onDone: () => void }) {
  const { profile } = useAuth();
  const verifiedPhone = (profile?.phone as string) ?? "";
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>("O+");
  const [fullName, setFullName] = useState("");
  const [hospitalName, setHospitalName] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return toast.error("Name is required");
    if (kind === "request" && !hospitalName.trim())
      return toast.error("Hospital name is required for a request");
    setBusy(true);
    try {
      const pos = await getPositionOnce();
      await createBloodEntry({
        data: {
          kind,
          blood_group: bloodGroup,
          full_name: fullName.trim(),
          hospital_name: kind === "request" ? hospitalName.trim() : undefined,
          notes: notes.trim() || undefined,
          lat: pos.lat,
          lng: pos.lng,
        },
      });
      toast.success(kind === "donor" ? "You're listed as a donor" : "Request posted");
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
        <Label className="text-sm font-medium">
          {kind === "donor" ? "Your blood group" : "Blood group needed"}
        </Label>
        <Select value={bloodGroup} onValueChange={(v) => setBloodGroup(v as BloodGroup)}>
          <SelectTrigger className="mt-1.5">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {BLOOD_GROUPS.map((g) => (
              <SelectItem key={g} value={g}>
                {g}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div>
        <Label className="text-sm font-medium">
          {kind === "donor" ? "Your name" : "Patient / contact name"}
        </Label>
        <Input
          className="mt-1.5"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Full name"
          required
        />
      </div>
      <VerifiedPhoneField phone={verifiedPhone} label="Phone number" />
      {kind === "request" && (
        <div>
          <Label className="text-sm font-medium">Hospital name</Label>
          <Input
            className="mt-1.5"
            value={hospitalName}
            onChange={(e) => setHospitalName(e.target.value)}
            placeholder="e.g. Govt Medical College, Kozhikode"
            required
          />
        </div>
      )}
      <div>
        <Label className="text-sm font-medium">Notes (optional)</Label>
        <Textarea
          className="mt-1.5"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={kind === "donor" ? "e.g. Available weekends only" : "e.g. Needed by Friday"}
          maxLength={200}
          rows={2}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        Only list a phone number that's really yours — listings can be reported and are taken down
        automatically once a few people flag one.
      </p>
      <Button type="submit" disabled={busy} className="h-12 w-full rounded-full font-bold">
        {busy ? "Saving…" : kind === "donor" ? "List me as a donor" : "Post request"}
      </Button>
    </form>
  );
}
