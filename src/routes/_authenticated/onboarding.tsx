import { pageHead } from "@/lib/metadata";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, lazy, Suspense } from "react";
import { useAuth } from "@/lib/auth";
import { getMe, updateProfile } from "@/lib/profile.functions";
import { upsertMyShop } from "@/lib/shop.functions";
import { upsertMyDriver } from "@/lib/driver.functions";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Store, Bike, Sparkles, Pencil } from "lucide-react";
import { toast } from "sonner";
import { errorMessage } from "@/lib/utils";
import { currencyForCountry } from "@/lib/orders";
import { getPositionOnce, reverseGeocodeLookup } from "@/lib/geo";
import { BusinessTypeWheel } from "@/components/business-type-wheel";
import { VerifiedPhoneField } from "@/components/account/verified-phone-field";
import { GstField } from "@/components/account/gst-field";
import { nameLabelForCategory, getShopCategoryOption } from "@/lib/market-categories";
import { CUISINES, type CuisineSlug } from "@/lib/cuisines";
import type { PickedLocation } from "@/components/location-picker";

const LocationPicker = lazy(() =>
  import("@/components/location-picker").then((m) => ({ default: m.LocationPicker })),
);

export const Route = createFileRoute("/_authenticated/onboarding")({
  validateSearch: (s: Record<string, unknown>): { role?: "shopkeeper" | "driver" } => ({
    role: s.role === "shopkeeper" || s.role === "driver" ? s.role : undefined,
  }),
  head: () =>
    pageHead(
      "Set up your profile",
      "Set up your shop or delivery partner profile on MOVEBY.",
      "/onboarding",
      { noindex: true },
    ),
  component: Onboarding,
});

function Onboarding() {
  const { user, profile, roles, refresh, loading } = useAuth();
  const navigate = useNavigate();
  const { role: requestedRole } = Route.useSearch();
  const [role, setRole] = useState<"shopkeeper" | "driver" | null>(requestedRole ?? null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (loading) return;
    // A role param means the user was sent here deliberately (e.g. via "Switch to
    // Delivery Partner" when they don't hold it yet) — don't bounce them back out.
    if (requestedRole) return;
    if (roles.includes("admin")) navigate({ to: "/admin" });
    else if (roles.includes("shopkeeper")) navigate({ to: "/shop/offers" });
    else if (roles.includes("driver")) navigate({ to: "/driver" });
  }, [roles, loading, navigate, requestedRole]);

  if (!user) return null;

  if (!role) {
    return (
      <AppShell title="Choose your role" subtitle="What brings you to MOVEBY?">
        <div className="grid gap-4 md:grid-cols-2">
          <button
            onClick={() => setRole("shopkeeper")}
            className="card-soft group p-8 text-left transition hover:shadow-elevated"
          >
            <Store className="h-8 w-8 text-primary" strokeWidth={1.5} />
            <h3 className="mt-6 text-xl font-bold">Business</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Take customer calls and dispatch orders to nearby delivery partners.
            </p>
          </button>
          <button
            onClick={() => setRole("driver")}
            className="card-soft group p-8 text-left transition hover:shadow-elevated"
          >
            <Bike className="h-8 w-8 text-primary" strokeWidth={1.5} />
            <h3 className="mt-6 text-xl font-bold">Delivery partner</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Accept orders from shops within 3 km of your live location.
            </p>
          </button>
        </div>
      </AppShell>
    );
  }

  const verifiedPhone = (profile?.phone as string) ?? "";

  return role === "shopkeeper" ? (
    <ShopkeeperForm
      onDone={async () => {
        await refresh();
        navigate({ to: "/shop/offers" });
      }}
      setBusy={setBusy}
      busy={busy}
      userId={user.id}
      verifiedPhone={verifiedPhone}
    />
  ) : (
    <DriverForm
      onDone={async () => {
        await refresh();
        navigate({ to: "/driver" });
      }}
      setBusy={setBusy}
      busy={busy}
      userId={user.id}
      verifiedPhone={verifiedPhone}
    />
  );
}

function ShopkeeperForm({
  onDone,
  setBusy,
  busy,
  userId,
  verifiedPhone,
}: {
  onDone: () => void;
  setBusy: (b: boolean) => void;
  busy: boolean;
  userId: string;
  verifiedPhone: string;
}) {
  const [f, setF] = useState({
    shop_name: "",
    shop_category: "",
    cuisine: "",
    address: "",
    whatsapp: "",
    gst_number: "",
    currency: "INR",
  });
  const [coords, setCoords] = useState<PickedLocation | null>(null);
  const [step, setStep] = useState<"category" | "building" | "form">("category");
  const nameLabel = nameLabelForCategory(f.shop_category);
  const chosenOption = getShopCategoryOption(f.shop_category);
  const showCuisine = f.shop_category === "restaurant" || f.shop_category === "bakery";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!coords) return toast.error("Choose your shop location (GPS or map) first");
    if (!f.shop_name.trim() || !f.address.trim())
      return toast.error("Shop name and address are required");
    if (!f.shop_category.trim()) return toast.error("Tell us what kind of business you are");
    setBusy(true);
    try {
      // Sequential, not concurrent: two server-fn calls fired together via
      // Promise.all were coming back "successful" on native (Capacitor's
      // native HTTP bridge) without the write actually landing - a bug
      // report confirmed by a database check right after, with nothing
      // written despite the success toast. One call at a time removes any
      // chance of the native bridge mixing up two in-flight responses.
      await updateProfile({ data: { whatsapp: f.whatsapp } });
      const shopResult = await upsertMyShop({
        data: {
          shop_name: f.shop_name,
          shop_category: f.shop_category.trim(),
          address: f.address,
          latitude: coords.lat,
          longitude: coords.lng,
          shop_phone: verifiedPhone || undefined,
          cuisine: showCuisine && f.cuisine ? (f.cuisine as CuisineSlug) : undefined,
          gst_number: f.gst_number || undefined,
          currency: f.currency,
        },
      });
      // Don't trust the calls above resolving as proof the write landed -
      // that's exactly what just failed silently. Re-read it back for real
      // before celebrating.
      const check = await getMe();
      if (!check.roles.includes("shopkeeper")) {
        throw new Error(
          `Saved but your shop profile isn't showing up yet (roles: ${JSON.stringify(check.roles)}). Please try again.`,
        );
      }
      if (shopResult.gstRejected) {
        toast.warning(
          "Saved, but that GST number didn't check out — no Verified badge yet. You can fix it in Shop settings.",
        );
      }
      toast.success("You're all set — welcome to MOVEBY");
      onDone();
    } catch (err) {
      toast.error(errorMessage(err, "Failed to submit"));
    } finally {
      setBusy(false);
    }
  };
  if (step === "category") {
    return (
      <CategoryPickerOverlay
        value={f.shop_category}
        onChange={(v) => setF({ ...f, shop_category: v })}
        onContinue={() => setStep("building")}
      />
    );
  }

  if (step === "building") {
    return <BuildingYourSpaceOverlay onDone={() => setStep("form")} />;
  }

  return (
    <AppShell title="Venture details" subtitle="Tell us about your venture">
      <form onSubmit={submit} className="card-elevated space-y-5 p-8">
        {chosenOption && (
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-border bg-muted/40 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <chosenOption.icon className="h-5 w-5 text-primary" />
              <span className="text-sm font-semibold">{chosenOption.label}</span>
            </div>
            <button
              type="button"
              onClick={() => setStep("category")}
              className="market-tap inline-flex items-center gap-1 text-xs font-medium text-primary"
            >
              <Pencil className="h-3 w-3" /> Change
            </button>
          </div>
        )}
        <Field label={nameLabel}>
          <Input
            value={f.shop_name}
            onChange={(e) => setF({ ...f, shop_name: e.target.value })}
            placeholder={nameLabel}
            required
          />
        </Field>
        <div className="grid gap-4 md:grid-cols-2">
          <VerifiedPhoneField phone={verifiedPhone} />
          <Field
            label="WhatsApp"
            labelAction={
              verifiedPhone.trim() && (
                <SameAsPhoneButton
                  onClick={() => setF((prev) => ({ ...prev, whatsapp: verifiedPhone }))}
                />
              )
            }
          >
            <Input
              value={f.whatsapp}
              onChange={(e) => setF({ ...f, whatsapp: e.target.value })}
              placeholder="+91…"
            />
          </Field>
        </div>
        <Field label="Full address">
          <Textarea
            value={f.address}
            onChange={(e) => setF({ ...f, address: e.target.value })}
            rows={3}
            required
          />
        </Field>
        {showCuisine && (
          <Field label="What kind of food do you serve?">
            <Select value={f.cuisine} onValueChange={(v) => setF({ ...f, cuisine: v })}>
              <SelectTrigger>
                <SelectValue placeholder="Pick the closest match" />
              </SelectTrigger>
              <SelectContent>
                {CUISINES.map((c) => (
                  <SelectItem key={c.slug} value={c.slug}>
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="mt-1.5 text-xs text-muted-foreground">
              Picks which photos you'll see when you add an offer or combo.
            </p>
          </Field>
        )}
        <GstField value={f.gst_number} onChange={(v) => setF({ ...f, gst_number: v })} />
        <Suspense
          fallback={
            <div className="rounded-xl border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
              Loading location tools…
            </div>
          }
        >
          <LocationPicker
            value={coords}
            onChange={(loc) => {
              setCoords(loc);
              if (loc.address && !f.address) setF((prev) => ({ ...prev, address: loc.address! }));
              if (loc.countryCode)
                setF((prev) => ({ ...prev, currency: currencyForCountry(loc.countryCode) }));
            }}
          />
        </Suspense>
        <Button
          type="submit"
          disabled={busy || !coords}
          className="h-11 w-full rounded-full font-semibold"
        >
          {busy ? "Submitting…" : "Save & continue"}
        </Button>
      </form>
    </AppShell>
  );
}

function DriverForm({
  onDone,
  setBusy,
  busy,
  userId,
  verifiedPhone,
}: {
  onDone: () => void;
  setBusy: (b: boolean) => void;
  busy: boolean;
  userId: string;
  verifiedPhone: string;
}) {
  const [f, setF] = useState({
    whatsapp: "",
    date_of_birth: "",
    home_address: "",
    emergency_contact: "",
    vehicle_type: "bike" as "walking" | "cycle" | "bike" | "car",
    vehicle_number: "",
    available_cash: "1000",
    currency: "INR",
  });

  // Drivers don't pick a location in this form (that comes from live GPS
  // once they're on the dashboard), so there's no map interaction to hang
  // currency detection off of — just take a quiet one-shot fix instead.
  // Best-effort: if it fails or times out, INR stays as the default and
  // the driver can still change it later in settings.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const fix = await getPositionOnce({ highAccuracy: false, timeout: 6000 });
        const geo = await reverseGeocodeLookup(fix.lat, fix.lng);
        if (!cancelled && geo.countryCode) {
          setF((prev) => ({ ...prev, currency: currencyForCountry(geo.countryCode) }));
        }
      } catch {
        /* ignore — INR default stands */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      // Sequential, not concurrent — see the matching comment in
      // ShopkeeperForm's submit for why.
      await updateProfile({ data: { whatsapp: f.whatsapp } });
      await upsertMyDriver({
        data: {
          date_of_birth: f.date_of_birth || undefined,
          home_address: f.home_address,
          emergency_contact: f.emergency_contact,
          vehicle_type: f.vehicle_type,
          vehicle_number: f.vehicle_number || undefined,
          available_cash: Number(f.available_cash) || 0,
          currency: f.currency,
        },
      });
      const check = await getMe();
      if (!check.roles.includes("driver")) {
        throw new Error(
          `Saved but your driver profile isn't showing up yet (roles: ${JSON.stringify(check.roles)}). Please try again.`,
        );
      }
      toast.success("You're all set — welcome to MOVEBY");
      onDone();
    } catch (err) {
      toast.error(errorMessage(err, "Failed to submit"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <AppShell title="Delivery partner details" subtitle="A few details and you're in">
      <form onSubmit={submit} className="card-elevated space-y-5 p-8">
        <div className="grid gap-4 md:grid-cols-2">
          <VerifiedPhoneField phone={verifiedPhone} />
          <Field
            label="WhatsApp"
            labelAction={
              verifiedPhone.trim() && (
                <SameAsPhoneButton
                  onClick={() => setF((prev) => ({ ...prev, whatsapp: verifiedPhone }))}
                />
              )
            }
          >
            <Input value={f.whatsapp} onChange={(e) => setF({ ...f, whatsapp: e.target.value })} />
          </Field>
          <Field label="Date of birth">
            <Input
              type="date"
              value={f.date_of_birth}
              onChange={(e) => setF({ ...f, date_of_birth: e.target.value })}
            />
          </Field>
          <Field
            label="Emergency contact"
            labelAction={
              verifiedPhone.trim() && (
                <SameAsPhoneButton
                  onClick={() => setF((prev) => ({ ...prev, emergency_contact: verifiedPhone }))}
                />
              )
            }
          >
            <Input
              value={f.emergency_contact}
              onChange={(e) => setF({ ...f, emergency_contact: e.target.value })}
            />
          </Field>
        </div>
        <Field label="Home address">
          <Textarea
            rows={2}
            value={f.home_address}
            onChange={(e) => setF({ ...f, home_address: e.target.value })}
          />
        </Field>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Vehicle type">
            <Select
              value={f.vehicle_type}
              onValueChange={(v) => setF({ ...f, vehicle_type: v as typeof f.vehicle_type })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(["walking", "cycle", "bike", "car"] as const).map((v) => (
                  <SelectItem key={v} value={v} className="capitalize">
                    {v}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Vehicle number (optional)">
            <Input
              value={f.vehicle_number}
              onChange={(e) => setF({ ...f, vehicle_number: e.target.value })}
            />
          </Field>
        </div>
        <Field
          label="Available cash (₹)"
          hint="You'll only see orders up to this amount, since you pay the shop up front."
        >
          <Input
            type="number"
            min="0"
            value={f.available_cash}
            onChange={(e) => setF({ ...f, available_cash: e.target.value })}
          />
        </Field>
        <Button type="submit" disabled={busy} className="h-11 w-full rounded-full font-semibold">
          {busy ? "Submitting…" : "Save & continue"}
        </Button>
      </form>
    </AppShell>
  );
}

function CategoryPickerOverlay({
  value,
  onChange,
  onContinue,
}: {
  value: string;
  onChange: (v: string) => void;
  onContinue: () => void;
}) {
  return (
    <AppShell title="What's your business?" subtitle="Pick one — you can change it anytime">
      <div className="relative">
        <div className="pointer-events-none absolute -inset-x-6 -top-10 h-40 rounded-full bg-primary/10 blur-3xl" />
        <div className="card-elevated relative space-y-5 border border-border/60 bg-card/80 p-8 backdrop-blur-xl">
          <BusinessTypeWheel value={value} onChange={onChange} />
          <Button
            type="button"
            disabled={!value.trim()}
            onClick={onContinue}
            className="h-11 w-full rounded-full font-semibold"
          >
            Continue
          </Button>
        </div>
      </div>
    </AppShell>
  );
}

function BuildingYourSpaceOverlay({ onDone }: { onDone: () => void }) {
  const [filled, setFilled] = useState(false);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setFilled(true));
    const t = setTimeout(onDone, 2800);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-background">
      <div className="flex flex-col items-center gap-5 px-8 text-center">
        <div className="grid h-16 w-16 place-items-center rounded-2xl bg-primary/10">
          <Sparkles className="h-8 w-8 animate-pulse text-primary" />
        </div>
        <p className="font-display text-xl text-foreground">Building your space…</p>
        <div className="h-1.5 w-56 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-[2600ms] ease-out"
            style={{ width: filled ? "100%" : "4%" }}
          />
        </div>
      </div>
    </div>
  );
}

function Field({
  label,
  hint,
  labelAction,
  children,
}: {
  label: string;
  hint?: string;
  labelAction?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <Label className="text-sm font-medium">{label}</Label>
        {labelAction}
      </div>
      <div className="mt-1.5">{children}</div>
      {hint && <p className="mt-1.5 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function SameAsPhoneButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-xs font-medium text-primary hover:underline"
    >
      Same as phone
    </button>
  );
}
