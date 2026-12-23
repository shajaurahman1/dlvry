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
import { Store, Bike } from "lucide-react";
import { toast } from "sonner";
import { errorMessage } from "@/lib/utils";
import { currencyForCountry } from "@/lib/orders";
import { getPositionOnce, reverseGeocodeLookup } from "@/lib/geo";
import type { PickedLocation } from "@/components/location-picker";

const LocationPicker = lazy(() =>
  import("@/components/location-picker").then((m) => ({ default: m.LocationPicker })),
);

export const Route = createFileRoute("/_authenticated/onboarding")({
  validateSearch: (s: Record<string, unknown>): { role?: "shopkeeper" | "driver" } => ({
    role: s.role === "shopkeeper" || s.role === "driver" ? s.role : undefined,
  }),
  head: () =>
    pageHead("Set up your profile", "Set up your shop or delivery partner profile on MOVEBY.", "/onboarding", { noindex: true }),
  component: Onboarding,
});

function Onboarding() {
  const { user, roles, refresh, loading } = useAuth();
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
    else if (roles.includes("shopkeeper")) navigate({ to: "/shop" });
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

  return role === "shopkeeper" ? (
    <ShopkeeperForm
      onDone={async () => {
        await refresh();
        navigate({ to: "/shop" });
      }}
      setBusy={setBusy}
      busy={busy}
      userId={user.id}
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
    />
  );
}

function ShopkeeperForm({
  onDone,
  setBusy,
  busy,
  userId,
}: {
  onDone: () => void;
  setBusy: (b: boolean) => void;
  busy: boolean;
  userId: string;
}) {
  const [f, setF] = useState({
    shop_name: "",
    shop_category: "grocery",
    address: "",
    phone: "",
    whatsapp: "",
    gst_number: "",
    currency: "INR",
  });
  const [coords, setCoords] = useState<PickedLocation | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!coords) return toast.error("Choose your shop location (GPS or map) first");
    if (!f.shop_name.trim() || !f.address.trim())
      return toast.error("Shop name and address are required");
    setBusy(true);
    try {
      // Sequential, not concurrent: two server-fn calls fired together via
      // Promise.all were coming back "successful" on native (Capacitor's
      // native HTTP bridge) without the write actually landing - a bug
      // report confirmed by a database check right after, with nothing
      // written despite the success toast. One call at a time removes any
      // chance of the native bridge mixing up two in-flight responses.
      await updateProfile({ data: { phone: f.phone, whatsapp: f.whatsapp } });
      await upsertMyShop({
        data: {
          shop_name: f.shop_name,
          shop_category: f.shop_category,
          address: f.address,
          latitude: coords.lat,
          longitude: coords.lng,
          shop_phone: f.phone || undefined,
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
      toast.success("You're all set — welcome to MOVEBY");
      onDone();
    } catch (err) {
      toast.error(errorMessage(err, "Failed to submit"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <AppShell title="Shop details" subtitle="Tell us about your shop">
      <form onSubmit={submit} className="card-elevated space-y-5 p-8">
        <Field label="Shop name">
          <Input
            value={f.shop_name}
            onChange={(e) => setF({ ...f, shop_name: e.target.value })}
            required
          />
        </Field>
        <Field label="Category">
          <Select value={f.shop_category} onValueChange={(v) => setF({ ...f, shop_category: v })}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {[
                "grocery",
                "pharmacy",
                "restaurant",
                "bakery",
                "stationery",
                "electronics",
                "tuition",
                "plumber",
                "electrician",
                "salon",
                "other",
              ].map((c) => (
                <SelectItem key={c} value={c} className="capitalize">
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Phone">
            <Input
              value={f.phone}
              onChange={(e) => setF({ ...f, phone: e.target.value })}
              placeholder="+91…"
            />
          </Field>
          <Field
            label="WhatsApp"
            labelAction={
              f.phone.trim() && (
                <SameAsPhoneButton
                  onClick={() => setF((prev) => ({ ...prev, whatsapp: prev.phone }))}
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
        <Field label="GST number (optional)">
          <Input
            value={f.gst_number}
            onChange={(e) => setF({ ...f, gst_number: e.target.value })}
          />
        </Field>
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
}: {
  onDone: () => void;
  setBusy: (b: boolean) => void;
  busy: boolean;
  userId: string;
}) {
  const [f, setF] = useState({
    phone: "",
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
      await updateProfile({ data: { phone: f.phone, whatsapp: f.whatsapp } });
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
          <Field label="Phone">
            <Input
              value={f.phone}
              onChange={(e) => setF({ ...f, phone: e.target.value })}
              required
            />
          </Field>
          <Field
            label="WhatsApp"
            labelAction={
              f.phone.trim() && (
                <SameAsPhoneButton
                  onClick={() => setF((prev) => ({ ...prev, whatsapp: prev.phone }))}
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
              f.phone.trim() && (
                <SameAsPhoneButton
                  onClick={() => setF((prev) => ({ ...prev, emergency_contact: prev.phone }))}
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
