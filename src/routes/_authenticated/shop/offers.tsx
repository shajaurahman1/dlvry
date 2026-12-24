import { pageHead } from "@/lib/metadata";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createOffer, listMyOffers, deleteOffer, scanMenu } from "@/lib/offers.functions";
import { SERVICE_SHOP_CATEGORY_SLUGS } from "@/lib/market-categories";
import { fmtCurrency } from "@/lib/orders";
import { errorMessage } from "@/lib/utils";
import { resizeImageToDataUrl } from "@/lib/resize-image";
import { toast } from "sonner";
import { Trash2, Tag, ImagePlus, X, ScanText } from "lucide-react";

export const Route = createFileRoute("/_authenticated/shop/offers")({
  head: () =>
    pageHead(
      "Market offers",
      "Post and manage your shop's offers on Moveby Market.",
      "/shop/offers",
      { noindex: true },
    ),
  component: ShopOffers,
});

type Duration = "day" | "week" | "month";

interface Offer {
  id: string;
  item_name: string;
  photo_url: string | null;
  price: number;
  unit: string | null;
  duration: Duration;
  posted_at: string;
  expires_at: string;
}

const DURATION_LABEL: Record<Duration, string> = {
  day: "Day offer",
  week: "Week offer",
  month: "Month offer",
};

const MAX_ACTIVE = 3;

function ShopOffers() {
  const { shop, roles, loading } = useAuth();
  const navigate = useNavigate();
  const [offers, setOffers] = useState<Offer[]>([]);
  const [itemName, setItemName] = useState("");
  const [price, setPrice] = useState("");
  const [unit, setUnit] = useState("");
  const [duration, setDuration] = useState<Duration>("day");
  const [photo, setPhoto] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [scanBusy, setScanBusy] = useState(false);

  const shopCategory = (shop?.shop_category as string | undefined) ?? "";
  const isServiceShop = SERVICE_SHOP_CATEGORY_SLUGS.includes(shopCategory);

  useEffect(() => {
    if (shopCategory === "tuition") setDuration("month");
  }, [shopCategory]);

  const pickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setPhotoBusy(true);
    try {
      setPhoto(await resizeImageToDataUrl(file));
    } catch {
      toast.error("Couldn't read that photo — try another one.");
    } finally {
      setPhotoBusy(false);
    }
  };

  useEffect(() => {
    if (loading) return;
    if (!roles.includes("shopkeeper") && !roles.includes("admin")) navigate({ to: "/onboarding" });
  }, [roles, loading, navigate]);

  const load = useCallback(async () => {
    const res = await listMyOffers();
    setOffers(res as unknown as Offer[]);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const now = Date.now();
  const active = offers.filter((o) => new Date(o.expires_at).getTime() > now);
  const slotsLeft = MAX_ACTIVE - active.length;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const priceNum = Number(price);
    if (!itemName.trim() || !(priceNum > 0)) {
      toast.error("Enter an item and a price above 0.");
      return;
    }
    setBusy(true);
    try {
      await createOffer({
        data: {
          item_name: itemName.trim(),
          price: priceNum,
          unit: unit.trim() || undefined,
          duration,
          photo: photo ?? undefined,
        },
      });
      toast.success("Offer posted");
      setItemName("");
      setPrice("");
      setUnit("");
      setPhoto(null);
      void load();
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't post this offer."));
    } finally {
      setBusy(false);
    }
  };

  const scanMenuPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (slotsLeft <= 0) {
      toast.error("All 3 slots are in use — remove an offer first.");
      return;
    }
    setScanBusy(true);
    try {
      // Bigger and sharper than a regular offer photo — this one only ever
      // gets read by the scanner, never stored, so legible price text
      // matters more than file size.
      const menuPhoto = await resizeImageToDataUrl(file, { maxDimension: 1600, quality: 0.8 });
      const { items } = await scanMenu({ data: { photo: menuPhoto } });
      const ordered = [...items].sort((a, b) => Number(b.isCombo) - Number(a.isCombo));
      const toPost = ordered.slice(0, slotsLeft);

      let posted = 0;
      for (const item of toPost) {
        try {
          await createOffer({
            data: {
              item_name: item.name,
              price: item.price,
              duration: shopCategory === "tuition" ? "month" : "week",
            },
          });
          posted += 1;
        } catch {
          // keep going — one bad item (e.g. a name recognizeItem rejects)
          // shouldn't sink the rest of the batch
        }
      }

      const skipped = items.length - posted;
      if (posted === 0) {
        toast.error("Couldn't post anything from that menu — try a clearer photo.");
      } else if (skipped > 0) {
        toast.success(`Posted ${posted} item${posted === 1 ? "" : "s"} from your menu`, {
          description: `${skipped} more didn't fit in your 3 active slots — remove an offer to post those too. No photos were added; add a real one per item if you'd like.`,
        });
      } else {
        toast.success(`Posted ${posted} item${posted === 1 ? "" : "s"} from your menu`, {
          description: "No photos were added — add a real one per item if you'd like.",
        });
      }
      void load();
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't read that menu photo."));
    } finally {
      setScanBusy(false);
    }
  };

  const remove = async (id: string) => {
    try {
      await deleteOffer({ data: { id } });
      toast.success("Offer removed");
      void load();
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't remove this offer."));
    }
  };

  return (
    <AppShell title="Market offers" subtitle={shop ? (shop.shop_name as string) : undefined}>
      <div className="card-soft flex items-center gap-3 p-4">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
          <ScanText className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">Scan your menu</p>
          <p className="text-xs text-muted-foreground">
            Upload a photo of your menu or price list — items and prices get read out and posted
            automatically.
          </p>
        </div>
        <label
          className={`market-tap shrink-0 rounded-full px-4 py-2 text-xs font-semibold ${
            slotsLeft <= 0 || scanBusy
              ? "cursor-not-allowed bg-muted text-muted-foreground"
              : "cursor-pointer bg-primary text-primary-foreground"
          }`}
        >
          {scanBusy ? "Scanning…" : "Scan"}
          <input
            type="file"
            accept="image/*"
            className="hidden"
            disabled={slotsLeft <= 0 || scanBusy}
            onChange={scanMenuPhoto}
          />
        </label>
      </div>

      <div className="card-elevated mt-4 p-5">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold">
            {slotsLeft > 0 ? `${slotsLeft} of ${MAX_ACTIVE} slots free` : "All 3 slots are in use"}
          </p>
        </div>
        <form onSubmit={submit} className="mt-4 space-y-4">
          <div>
            <Label htmlFor="item_name">What's on offer</Label>
            <Input
              id="item_name"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder={isServiceShop ? "e.g. Home tutoring, Grade 10" : "e.g. Beef, fresh cut"}
              maxLength={80}
              disabled={slotsLeft <= 0}
            />
          </div>
          <div>
            <Label>Photo (optional)</Label>
            <div className="mt-1.5">
              {photo ? (
                <div className="relative h-32 w-32 overflow-hidden rounded-xl">
                  <img src={photo} alt="" className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setPhoto(null)}
                    aria-label="Remove photo"
                    className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-black/60 text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <label className="market-tap flex h-32 w-32 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-border bg-muted/40 text-muted-foreground">
                  <ImagePlus className="h-5 w-5" />
                  <span className="text-[11px] font-medium">
                    {photoBusy ? "Loading…" : "Add photo"}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={slotsLeft <= 0 || photoBusy}
                    onChange={pickPhoto}
                  />
                </label>
              )}
              <p className="mt-1.5 text-xs text-muted-foreground">
                A real photo of what you're selling — no stock photos are used here.
              </p>
            </div>
          </div>
          <div className="flex gap-3">
            <div className="flex-1">
              <Label htmlFor="price">Price</Label>
              <Input
                id="price"
                type="number"
                min={1}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="320"
                disabled={slotsLeft <= 0}
              />
            </div>
            <div className="flex-1">
              <Label htmlFor="unit">Per (optional)</Label>
              <Input
                id="unit"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder={isServiceShop ? "hr, visit, month…" : "kg, pack…"}
                maxLength={20}
                disabled={slotsLeft <= 0}
              />
            </div>
          </div>
          <div>
            <Label>How long</Label>
            <Select
              value={duration}
              onValueChange={(v) => setDuration(v as Duration)}
              disabled={slotsLeft <= 0}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="day">Day offer — 24 hours</SelectItem>
                <SelectItem value="week">Week offer — 7 days</SelectItem>
                <SelectItem value="month">Month offer — 30 days</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button
            type="submit"
            disabled={busy || slotsLeft <= 0}
            className="w-full rounded-full font-semibold"
          >
            {slotsLeft <= 0 ? "Remove an offer to post a new one" : "Post offer"}
          </Button>
        </form>
      </div>

      <div className="mt-6 space-y-2">
        {active.map((o) => (
          <div key={o.id} className="card-soft flex items-center justify-between p-4">
            <Link
              to="/market/offer/$id"
              params={{ id: o.id }}
              className="flex min-w-0 flex-1 items-center gap-3"
            >
              {o.photo_url ? (
                <img
                  src={o.photo_url}
                  alt=""
                  className="h-9 w-9 shrink-0 rounded-full object-cover"
                />
              ) : (
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                  <Tag className="h-4 w-4" />
                </span>
              )}
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{o.item_name}</p>
                <p className="text-xs text-muted-foreground">
                  {fmtCurrency(o.price)}
                  {o.unit ? `/${o.unit}` : ""} · {DURATION_LABEL[o.duration]}
                </p>
              </div>
            </Link>
            <button
              type="button"
              aria-label={`Remove ${o.item_name}`}
              onClick={() => remove(o.id)}
              className="shrink-0 rounded-full p-2 text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
        {active.length === 0 && (
          <div className="card-soft p-8 text-center text-sm text-muted-foreground">
            No active offers yet — post one above.
          </div>
        )}
      </div>
    </AppShell>
  );
}
