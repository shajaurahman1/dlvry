import { pageHead } from "@/lib/metadata";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { DlvryLogo } from "@/components/brand/logo";
import { useAuth } from "@/lib/auth";
import { useLiveLocation, getPositionOnce } from "@/lib/geo";
import {
  createFitnessTrainerProvider,
  deleteFitnessTrainerProvider,
  listMyFitnessTrainerProviders,
  listNearbyFitnessTrainerProviders,
} from "@/lib/services/fitness-trainer.functions";
import { errorMessage } from "@/lib/utils";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ReportButton } from "@/components/market/report-button";
import { VerifiedPhoneField } from "@/components/account/verified-phone-field";
import { ArrowLeft, Dumbbell, Link as LinkIcon, MapPin, Phone, Trash2 } from "lucide-react";

export const Route = createFileRoute("/services/fitness-trainer")({
  head: () =>
    pageHead(
      "Fitness training",
      "Find a fitness trainer near you, or list yourself so people can call you directly.",
      "/services/fitness-trainer",
    ),
  component: FitnessTrainerPage,
});

interface ProviderEntry {
  id: string;
  full_name: string;
  phone: string;
  subject: string;
  description: string | null;
  social_link: string | null;
  distance_km: number;
}

interface MyProviderEntry {
  id: string;
  subject: string;
}

function FitnessTrainerPage() {
  const { user } = useAuth();
  const loc = useLiveLocation(false);
  const [radiusKm, setRadiusKm] = useState(10);
  const [entries, setEntries] = useState<ProviderEntry[]>([]);
  const [loadingEntries, setLoadingEntries] = useState(false);
  const [myEntries, setMyEntries] = useState<MyProviderEntry[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const coordsRef = useRef<{ lat: number; lng: number } | null>(null);
  if (loc.status === "granted" && loc.coords) coordsRef.current = loc.coords;

  const loadMine = () => {
    if (!user) return;
    void listMyFitnessTrainerProviders()
      .then((rows) => setMyEntries(rows as unknown as MyProviderEntry[]))
      .catch(() => {});
  };

  useEffect(loadMine, [user]);

  useEffect(() => {
    if (loc.status !== "granted" || !loc.coords) return;
    const c = loc.coords;
    setLoadingEntries(true);
    listNearbyFitnessTrainerProviders({ data: { lat: c.lat, lng: c.lng, radiusKm } })
      .then((rows) => setEntries(rows as unknown as ProviderEntry[]))
      .catch((err) => toast.error(errorMessage(err, "Couldn't load nearby listings.")))
      .finally(() => setLoadingEntries(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loc.status, loc.coords?.lat, loc.coords?.lng, radiusKm]);

  const openForm = () => {
    if (!user) {
      toast("Sign in first", { description: "So people can be sure it's really you." });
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
      await deleteFitnessTrainerProvider({ data: { id } });
      toast.success("Listing removed");
    } catch (err) {
      loadMine();
      toast.error(errorMessage(err, "Couldn't remove listing"));
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-emerald-600 via-emerald-700 to-teal-900 pb-shell">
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

        <div className="market-card-enter relative mt-4 overflow-hidden rounded-3xl bg-white p-7 text-emerald-700 shadow-[0_0_50px_-10px_rgba(0,0,0,0.35)]">
          <div className="absolute -right-6 -top-6 h-32 w-32 rounded-full bg-emerald-500/10 blur-2xl" />
          <div className="absolute -bottom-8 -left-4 h-28 w-28 rounded-full bg-emerald-500/10 blur-2xl" />
          <div className="relative">
            <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-emerald-600/80">
              <Dumbbell className="h-4 w-4" />
              Fitness training
            </div>
            <h1 className="font-display mt-2 text-2xl text-emerald-700 sm:text-3xl">
              Need a fitness trainer? Find one nearby.
            </h1>
            <p className="mt-3 text-sm font-medium text-emerald-700/80">
              Work as a fitness trainer? List yourself so people nearby can call you directly.
            </p>
            <div className="mt-5">
              <Button
                onClick={openForm}
                className="h-11 rounded-full bg-emerald-600 px-5 text-sm font-bold text-white hover:bg-emerald-700"
              >
                <Dumbbell className="mr-1.5 h-4 w-4" /> List yourself as a fitness trainer
              </Button>
            </div>
          </div>
        </div>

        {user && myEntries.length > 0 && (
          <div className="mt-5 space-y-2">
            {myEntries.map((e) => (
              <div
                key={e.id}
                className="card-soft flex items-center justify-between gap-3 bg-white p-3.5 text-sm text-emerald-700"
              >
                <span>
                  Your listing · <strong>{e.subject}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => removeEntry(e.id)}
                  className="market-tap inline-flex items-center gap-1 text-xs font-medium text-emerald-500/70 hover:text-emerald-700"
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
            min={2}
            max={40}
            step={2}
            className="mt-3 [--primary:#a7f3d0]"
          />

          <div className="mt-4">
            {loc.status !== "granted" && (
              <div className="card-soft flex items-center gap-3 bg-white p-5">
                <MapPin className="h-5 w-5 shrink-0 text-emerald-500/70" />
                <div className="text-sm">
                  <p className="font-medium text-emerald-700">
                    {loc.status === "loading" || loc.status === "searching"
                      ? "Finding your location…"
                      : "Turn on location to see who's nearby"}
                  </p>
                  {loc.status !== "loading" && loc.status !== "searching" && (
                    <button
                      type="button"
                      onClick={loc.retry}
                      className="mt-1 text-xs font-medium text-emerald-600 underline"
                    >
                      Try again
                    </button>
                  )}
                </div>
              </div>
            )}

            {loc.status === "granted" && !loadingEntries && entries.length === 0 && (
              <div className="card-soft bg-white p-8 text-center text-sm text-emerald-700/70">
                Nobody listed within {radiusKm} km yet — try widening the range, or be the first.
              </div>
            )}

            {loc.status === "granted" && entries.length > 0 && (
              <div className="space-y-3">
                {entries.map((e) => (
                  <ProviderCard key={e.id} entry={e} />
                ))}
              </div>
            )}
          </div>
        </section>

        <p className="pb-2 text-center text-[11px] leading-relaxed text-white/70">
          Listings are shared directly between people — MOVEBY doesn't verify skills, fees, or
          identity. Always confirm details directly with the fitness trainer.
        </p>
      </main>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>List yourself as a fitness trainer</DialogTitle>
          </DialogHeader>
          <ProviderForm
            onDone={() => {
              setFormOpen(false);
              loadMine();
              if (coordsRef.current) {
                const c = coordsRef.current;
                setLoadingEntries(true);
                listNearbyFitnessTrainerProviders({ data: { lat: c.lat, lng: c.lng, radiusKm } })
                  .then((rows) => setEntries(rows as unknown as ProviderEntry[]))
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

function ProviderCard({ entry }: { entry: ProviderEntry }) {
  return (
    <div className="card-soft flex items-start gap-3 bg-white p-4">
      <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-900 text-white">
        <Dumbbell className="h-5 w-5" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate text-sm font-bold text-emerald-700">{entry.full_name}</p>
          <ReportButton
            listingType="fitness-trainer"
            listingId={entry.id}
            className="ml-auto text-emerald-700"
          />
        </div>
        <p className="truncate text-xs font-semibold text-emerald-700/80">{entry.subject}</p>
        {entry.description && (
          <p className="mt-1 whitespace-pre-line text-xs text-emerald-700/60">
            {entry.description}
          </p>
        )}
        <div className="mt-1 flex items-center gap-2 text-xs text-emerald-700/60">
          <span>{entry.distance_km.toFixed(1)} km away</span>
          {entry.social_link && (
            <a
              href={entry.social_link}
              target="_blank"
              rel="noopener noreferrer"
              className="market-tap inline-flex items-center gap-0.5 font-semibold text-emerald-600 underline"
            >
              <LinkIcon className="h-3 w-3" /> Profile
            </a>
          )}
        </div>
      </div>
      <a
        href={`tel:${entry.phone}`}
        className="market-tap grid h-10 w-10 shrink-0 place-items-center rounded-full bg-emerald-600 text-white"
        aria-label={`Call ${entry.full_name}`}
      >
        <Phone className="h-4 w-4" />
      </a>
    </div>
  );
}

function ProviderForm({ onDone }: { onDone: () => void }) {
  const { profile } = useAuth();
  const verifiedPhone = (profile?.phone as string) ?? "";
  const [fullName, setFullName] = useState("");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [socialLink, setSocialLink] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !subject.trim())
      return toast.error("Name and what you offer are required");
    setBusy(true);
    try {
      const pos = await getPositionOnce();
      await createFitnessTrainerProvider({
        data: {
          full_name: fullName.trim(),
          subject: subject.trim(),
          description: description.trim() || undefined,
          social_link: socialLink.trim() || undefined,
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
        <Label className="text-sm font-medium">What you offer</Label>
        <Input
          className="mt-1.5"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="e.g. Home workouts, weight loss, yoga"
          maxLength={80}
          required
        />
      </div>
      <div>
        <Label className="text-sm font-medium">Tell people more (optional)</Label>
        <Textarea
          className="mt-1.5"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Experience, rates, working hours…"
          maxLength={400}
          rows={4}
        />
        <p className="mt-1 text-xs text-muted-foreground">
          Up to 3–4 lines ({description.length}/400)
        </p>
      </div>
      <div>
        <Label className="text-sm font-medium">Social link or website (optional)</Label>
        <Input
          className="mt-1.5"
          value={socialLink}
          onChange={(e) => setSocialLink(e.target.value)}
          placeholder="Instagram, Facebook, or your website"
          maxLength={300}
        />
        <p className="mt-1 text-xs text-muted-foreground">
          Shown as a tap-through link on your card, so people can see your work before calling.
        </p>
      </div>
      <p className="text-xs text-muted-foreground">
        Only list a phone number that's really yours — listings can be reported and are taken down
        automatically once a few people flag one.
      </p>
      <Button type="submit" disabled={busy} className="h-12 w-full rounded-full font-bold">
        {busy ? "Saving…" : "List myself"}
      </Button>
    </form>
  );
}
