import { pageHead } from "@/lib/metadata";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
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
import {
  createOffer,
  listMyOffers,
  deleteOffer,
  scanMenu,
  updateOfferPhoto,
  uploadOfferPhoto,
} from "@/lib/offers.functions";
import { listMyCatalog } from "@/lib/shop-catalog.functions";
import { SERVICE_SHOP_CATEGORY_SLUGS, getCategoryBySlug } from "@/lib/market-categories";
import { fmtCurrency } from "@/lib/orders";
import { errorMessage } from "@/lib/utils";
import { resizeImageToDataUrl } from "@/lib/resize-image";
import { StockPhotoPicker } from "@/components/shop/stock-photo-picker";
import { BarcodeScanner } from "@/components/shop/barcode-scanner";
import { ImageCropper } from "@/components/ui/image-cropper";
import { Checkbox } from "@/components/ui/checkbox";
import { FeedbackBox } from "@/components/account/feedback-box";
import { toast } from "sonner";
import {
  Trash2,
  Tag,
  ImagePlus,
  ScanText,
  Camera,
  ScanBarcode,
  Pencil,
  Truck,
  ShieldCheck,
  Settings,
  Printer,
  X,
} from "lucide-react";
import {
  TuitionPoster,
  POSTER_TEMPLATES,
  type PosterTemplateId,
} from "@/components/shop/tuition-poster";

// Common units shown as one-tap chips before falling back to a bigger list
// (via "Other") or free typing (via "Custom") — covers what most shops in
// Kerala actually sell by, with the true long-tail still reachable.
const COMMON_UNITS = ["kg", "g", "litre", "ml", "piece", "dozen", "pack"];
const MORE_UNITS = [
  "bunch",
  "box",
  "bottle",
  "bag",
  "set",
  "pair",
  "plate",
  "bowl",
  "quintal",
  "sqft",
  "metre",
];
const COMMON_UNITS_SERVICE = ["hour", "visit", "day", "month", "job"];
const MORE_UNITS_SERVICE = ["session", "sqft", "km", "week", "night"];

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
  category: string | null;
  photo_url: string | null;
  price: number;
  unit: string | null;
  duration: Duration;
  posted_at: string;
  expires_at: string;
  is_combo: number;
  support_code: string | null;
}

const DURATION_LABEL: Record<Duration, string> = {
  day: "Day offer",
  week: "Week offer",
  month: "Month offer",
};

// Mirrors MAX_ACTIVE_COMBO_OFFERS / MAX_ACTIVE_MENU_ITEMS in offers.functions.ts
const MAX_COMBOS = 10;
const MAX_MENU_ITEMS = 60;

function ShopOffers() {
  const { shop, roles, loading } = useAuth();
  const navigate = useNavigate();
  const [offers, setOffers] = useState<Offer[]>([]);
  const [itemName, setItemName] = useState("");
  const [price, setPrice] = useState("");
  const [unit, setUnit] = useState("");
  const [duration, setDuration] = useState<Duration>("day");
  const [isCombo, setIsCombo] = useState(true);
  const [stockPhoto, setStockPhoto] = useState<string | null>(null);
  const [dealNoteEnabled, setDealNoteEnabled] = useState(false);
  const [promoNote, setPromoNote] = useState("");
  const [showMoreUnits, setShowMoreUnits] = useState(false);
  const [customUnit, setCustomUnit] = useState(false);
  const [busy, setBusy] = useState(false);
  const [scanBusy, setScanBusy] = useState(false);
  const [barcodeOpen, setBarcodeOpen] = useState(false);
  const [barcodePhotoUrl, setBarcodePhotoUrl] = useState<string | null>(null);
  const [editingOffer, setEditingOffer] = useState<Offer | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [barcodePhotoBusy, setBarcodePhotoBusy] = useState(false);
  const [myCatalog, setMyCatalog] = useState<
    { id: string; item_name: string; photo_url: string | null }[]
  >([]);
  const [originalPrice, setOriginalPrice] = useState("");
  const [posterTemplate, setPosterTemplate] = useState<PosterTemplateId>("bold");
  const [description, setDescription] = useState("");
  const posterRef = useRef<HTMLDivElement>(null);
  const [ownPhoto, setOwnPhoto] = useState<string | null>(null);
  const [pendingOwnPhotoFile, setPendingOwnPhotoFile] = useState<File | null>(null);
  const [ownPhotoCropOpen, setOwnPhotoCropOpen] = useState(false);

  const shopCategory = (shop?.shop_category as string | undefined) ?? "";
  const cuisine = (shop?.cuisine as string | undefined) ?? null;
  const shopAddress = (shop?.address as string | undefined) ?? "";
  const shopPhone = (shop?.shop_phone as string | undefined) ?? "";
  const shopCurrency = (shop?.currency as string | undefined) ?? "INR";
  const isServiceShop = SERVICE_SHOP_CATEGORY_SLUGS.includes(shopCategory);
  // Only shops that actually hand out a menu/price-list benefit from
  // photographing one — a grocery/fish/chicken shop just prices individual
  // items, there's nothing to scan.
  const hasMenu = shopCategory === "restaurant" || shopCategory === "bakery";

  useEffect(() => {
    // Tuition classes are always meant to be seen on the home page/search
    // (that's the whole point of the poster builder below) — there's no
    // "plain menu item" mode for them, unlike a restaurant's full menu.
    if (shopCategory === "tuition") {
      setDuration("month");
      setIsCombo(true);
    }
  }, [shopCategory]);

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

  useEffect(() => {
    void listMyCatalog().then(setMyCatalog);
  }, []);

  const pickFromCatalog = (item: { item_name: string; photo_url: string | null }) => {
    setItemName(item.item_name);
    if (item.photo_url) setStockPhoto(item.photo_url);
  };

  const now = Date.now();
  const active = offers.filter((o) => new Date(o.expires_at).getTime() > now);
  const activeCombos = active.filter((o) => o.is_combo);
  const activeMenuItems = active.filter((o) => !o.is_combo);
  const comboSlotsLeft = MAX_COMBOS - activeCombos.length;
  const menuSlotsLeft = MAX_MENU_ITEMS - activeMenuItems.length;
  const slotsLeft = isCombo ? comboSlotsLeft : menuSlotsLeft;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const priceNum = Number(price);
    if (!itemName.trim() || !(priceNum > 0)) {
      toast.error("Enter an item and a price above 0.");
      return;
    }
    setBusy(true);
    try {
      let posterPhotoUrl: string | undefined;
      if (shopCategory === "tuition" && ownPhoto) {
        try {
          const uploaded = await uploadOfferPhoto({ data: { dataUrl: ownPhoto } });
          posterPhotoUrl = uploaded.url;
        } catch (err) {
          console.error("Own photo upload failed", err);
        }
      } else if (shopCategory === "tuition" && posterRef.current) {
        try {
          const { toPng } = await import("html-to-image");
          const dataUrl = await toPng(posterRef.current, { pixelRatio: 2 });
          const uploaded = await uploadOfferPhoto({ data: { dataUrl } });
          posterPhotoUrl = uploaded.url;
        } catch (err) {
          // Not fatal — the offer still posts, just without the poster as
          // its photo, falling back to whatever matchStockPhoto() finds.
          console.error("Poster snapshot failed", err);
        }
      }
      await createOffer({
        data: {
          item_name: itemName.trim(),
          price: priceNum,
          unit: unit.trim() || undefined,
          duration,
          is_combo: isCombo,
          stock_photo: posterPhotoUrl ?? stockPhoto ?? undefined,
          promo_note: promoNote.trim() || undefined,
          description: description.trim() || undefined,
        },
      });
      toast.success(isCombo ? "Offer posted" : "Menu item added");
      setItemName("");
      setPrice("");
      setUnit("");
      setCustomUnit(false);
      setShowMoreUnits(false);
      setStockPhoto(null);
      setDealNoteEnabled(false);
      setPromoNote("");
      setOriginalPrice("");
      setPosterTemplate("bold");
      setDescription("");
      setOwnPhoto(null);
      void load();
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't post this offer."));
    } finally {
      setBusy(false);
    }
  };

  const resizeOfferPhoto = async (dataUrl: string) => {
    if (!editingOffer) return;
    setPhotoBusy(true);
    try {
      await updateOfferPhoto({ data: { id: editingOffer.id, dataUrl } });
      toast.success("Photo updated");
      setEditingOffer(null);
      void load();
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't update this photo."));
    } finally {
      setPhotoBusy(false);
    }
  };

  // The barcode scanner hands back whatever photo Open Food Facts has, at
  // whatever crop/angle its contributor shot it — this cropper is the
  // shopkeeper's chance to reframe it exactly how they want before it
  // becomes the offer's photo, same tool as resizing a posted offer's photo.
  const confirmBarcodePhoto = async (dataUrl: string) => {
    setBarcodePhotoBusy(true);
    try {
      const { url } = await uploadOfferPhoto({ data: { dataUrl } });
      setStockPhoto(url);
      setBarcodePhotoUrl(null);
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't use this photo."));
    } finally {
      setBarcodePhotoBusy(false);
    }
  };

  const onOwnPhotoChosen = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setPendingOwnPhotoFile(f);
    setOwnPhotoCropOpen(true);
  };

  const scanMenuPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (comboSlotsLeft <= 0 && menuSlotsLeft <= 0) {
      toast.error("You're out of slots for both menu items and specials — remove one first.");
      return;
    }
    setScanBusy(true);
    try {
      // Bigger and sharper than a regular offer photo — this one only ever
      // gets read by the scanner, never stored, so legible price text
      // matters more than file size.
      const menuPhoto = await resizeImageToDataUrl(file, { maxDimension: 1600, quality: 0.8 });
      const { items } = await scanMenu({ data: { photo: menuPhoto } });

      let posted = 0;
      let comboRoom = comboSlotsLeft;
      let menuRoom = menuSlotsLeft;
      for (const item of items) {
        const room = item.isCombo ? comboRoom : menuRoom;
        if (room <= 0) continue;
        try {
          await createOffer({
            data: {
              item_name: item.name,
              price: item.price,
              duration: shopCategory === "tuition" ? "month" : "week",
              is_combo: item.isCombo,
              stock_photo: item.stockPhoto ?? undefined,
            },
          });
          posted += 1;
          if (item.isCombo) comboRoom -= 1;
          else menuRoom -= 1;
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
          description: `${skipped} more didn't fit in your slots — remove something to post those too. A few items got a generic stand-in photo; everything else has none — add a real one per item if you'd like.`,
        });
      } else {
        toast.success(`Posted ${posted} item${posted === 1 ? "" : "s"} from your menu`, {
          description: "A few items got a generic stand-in photo; everything else has none.",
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
    <AppShell
      title="Market offers"
      subtitle={shop ? (shop.shop_name as string) : undefined}
      actions={
        <Button
          variant="outline"
          size="icon"
          className="h-11 w-11 shrink-0 rounded-full"
          onClick={() => navigate({ to: "/shop/settings" })}
          aria-label="Edit shop"
        >
          <Settings className="h-4 w-4" />
        </Button>
      }
    >
      {!isServiceShop && (
        <Link
          to="/shop"
          className="mb-6 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <Truck className="h-3.5 w-3.5" /> New delivery request & order dispatch
        </Link>
      )}
      {hasMenu && (
        <div className="card-soft p-4">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
              <ScanText className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">Scan your menu</p>
              <p className="text-xs text-muted-foreground">
                Take or upload a photo of your menu or price list — items and prices get read out
                and posted automatically.
              </p>
            </div>
          </div>
          <div className="mt-3 flex gap-2">
            {(
              [
                { label: "Take photo", icon: Camera, capture: "environment" as const },
                { label: "From gallery", icon: ImagePlus, capture: undefined },
              ] as const
            ).map(({ label, icon: Icon, capture }) => (
              <label
                key={label}
                className={`market-tap flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold ${
                  (comboSlotsLeft <= 0 && menuSlotsLeft <= 0) || scanBusy
                    ? "cursor-not-allowed bg-muted text-muted-foreground"
                    : "cursor-pointer bg-primary text-primary-foreground"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {scanBusy ? "Scanning…" : label}
                <input
                  type="file"
                  accept="image/*"
                  capture={capture}
                  className="hidden"
                  disabled={(comboSlotsLeft <= 0 && menuSlotsLeft <= 0) || scanBusy}
                  onChange={scanMenuPhoto}
                />
              </label>
            ))}
          </div>
        </div>
      )}

      {!isServiceShop && (
        <div className={`card-soft p-4 ${hasMenu ? "mt-4" : ""}`}>
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
              <ScanBarcode className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">Scan a barcode</p>
              <p className="text-xs text-muted-foreground">
                For branded, packaged items — scan the barcode and we'll try to fill in the name and
                photo for you automatically.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setBarcodeOpen(true)}
            disabled={slotsLeft <= 0}
            className={`market-tap mt-3 flex w-full items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold ${
              slotsLeft <= 0
                ? "cursor-not-allowed bg-muted text-muted-foreground"
                : "cursor-pointer bg-primary text-primary-foreground"
            }`}
          >
            <ScanBarcode className="h-3.5 w-3.5" /> Scan barcode
          </button>
        </div>
      )}

      {shopCategory !== "tuition" && (
        <Link to="/shop/combo" className="card-soft market-tap mt-4 flex items-center gap-3 p-4">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
            <Tag className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">Build a combo offer</p>
            <p className="text-xs text-muted-foreground">
              Tap together a few of your own menu items into one combo and set its price.
            </p>
          </div>
        </Link>
      )}

      <div className="card-elevated mt-4 p-5">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold">
            {shopCategory === "tuition"
              ? `${comboSlotsLeft} of ${MAX_COMBOS} class slots free`
              : `${comboSlotsLeft} of ${MAX_COMBOS} special slots · ${menuSlotsLeft} of ${MAX_MENU_ITEMS} menu slots free`}
          </p>
        </div>
        {shopCategory !== "tuition" && (
          <>
            <div className="mt-3 flex gap-2 rounded-full bg-muted p-1">
              <button
                type="button"
                onClick={() => setIsCombo(true)}
                className={`market-tap flex-1 rounded-full py-1.5 text-xs font-semibold ${
                  isCombo ? "bg-primary text-primary-foreground" : "text-muted-foreground"
                }`}
              >
                Special / offer
              </button>
              <button
                type="button"
                onClick={() => setIsCombo(false)}
                className={`market-tap flex-1 rounded-full py-1.5 text-xs font-semibold ${
                  !isCombo ? "bg-primary text-primary-foreground" : "text-muted-foreground"
                }`}
              >
                Plain menu item
              </button>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              {isCombo
                ? "Shows on the home page and search — for your specials and combo deals."
                : "Shows only on your own shop page — for everything else on your menu."}
            </p>
          </>
        )}
        {myCatalog.length > 0 && (
          <div className="mt-4">
            <Label>My items</Label>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Tap one to fill in the name and photo below.
            </p>
            <div className="mt-1.5 flex gap-2 overflow-x-auto pb-1">
              {myCatalog.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => pickFromCatalog(item)}
                  disabled={slotsLeft <= 0}
                  className="market-tap flex shrink-0 flex-col items-center gap-1 disabled:opacity-50"
                >
                  <div className="h-12 w-12 overflow-hidden rounded-lg bg-muted">
                    {item.photo_url ? (
                      <img
                        src={item.photo_url}
                        alt={item.item_name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="grid h-full w-full place-items-center text-muted-foreground">
                        <Tag className="h-4 w-4" />
                      </span>
                    )}
                  </div>
                  <span className="max-w-[3.5rem] truncate text-[10px] text-muted-foreground">
                    {item.item_name}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
        <form onSubmit={submit} className="mt-4 space-y-4">
          {!isServiceShop && (
            <div>
              <Label>Photo (optional)</Label>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Pick one first — if it has a name, it fills in "What's on offer" for you below.
              </p>
              <div className="mt-1.5">
                <StockPhotoPicker
                  cuisine={cuisine}
                  shopCategory={shopCategory}
                  value={stockPhoto}
                  onChange={setStockPhoto}
                  onPickLabel={(label) => setItemName((cur) => (cur.trim() ? cur : label))}
                />
              </div>
            </div>
          )}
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
          <div>
            <Label>Per (optional)</Label>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {(isServiceShop ? COMMON_UNITS_SERVICE : COMMON_UNITS).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => {
                    setUnit(u);
                    setCustomUnit(false);
                  }}
                  disabled={slotsLeft <= 0}
                  className={`market-tap rounded-full px-3 py-1.5 text-xs font-semibold disabled:opacity-50 ${
                    unit === u && !customUnit
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  {u}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setShowMoreUnits((v) => !v)}
                disabled={slotsLeft <= 0}
                className={`market-tap rounded-full px-3 py-1.5 text-xs font-semibold disabled:opacity-50 ${
                  showMoreUnits
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                Other
              </button>
            </div>
            {showMoreUnits && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(isServiceShop ? MORE_UNITS_SERVICE : MORE_UNITS).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => {
                      setUnit(u);
                      setCustomUnit(false);
                    }}
                    disabled={slotsLeft <= 0}
                    className={`market-tap rounded-full px-3 py-1.5 text-xs font-semibold disabled:opacity-50 ${
                      unit === u && !customUnit
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {u}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setCustomUnit(true);
                    setUnit("");
                  }}
                  disabled={slotsLeft <= 0}
                  className={`market-tap rounded-full px-3 py-1.5 text-xs font-semibold disabled:opacity-50 ${
                    customUnit
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  Custom…
                </button>
              </div>
            )}
            {customUnit && (
              <Input
                className="mt-2"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="Type your own"
                maxLength={20}
                disabled={slotsLeft <= 0}
              />
            )}
          </div>
          {!isServiceShop && (
            <div>
              <label className="flex items-center gap-2 text-sm font-medium">
                <Checkbox
                  checked={dealNoteEnabled}
                  onCheckedChange={(v) => {
                    const on = v === true;
                    setDealNoteEnabled(on);
                    if (!on) setPromoNote("");
                  }}
                  disabled={slotsLeft <= 0}
                />
                Add a deal note — "Buy 2 Get 1 Free", pack size, etc.
              </label>
              {dealNoteEnabled && (
                <>
                  <textarea
                    id="promo_note"
                    value={promoNote}
                    onChange={(e) =>
                      setPromoNote(e.target.value.split("\n").slice(0, 3).join("\n"))
                    }
                    placeholder={"Buy 2 Get 1 Free\n6 pieces per pack"}
                    maxLength={150}
                    rows={2}
                    disabled={slotsLeft <= 0}
                    className="mt-2 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground/70"
                  />
                  <p className="mt-1 text-xs text-muted-foreground">
                    Up to 3 short lines, your own words — shown big, right under the item name
                    wherever this offer appears.
                  </p>
                </>
              )}
            </div>
          )}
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
          {shopCategory === "tuition" && (
            <div>
              <Label>Create a poster (optional)</Label>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Once you've added the class name and price above, a poster appears here that you can
                print or screenshot to share.
              </p>
              <div className="mt-3">
                <Label htmlFor="original_price">Price before the offer (optional)</Label>
                <Input
                  id="original_price"
                  type="number"
                  min={1}
                  value={originalPrice}
                  onChange={(e) => setOriginalPrice(e.target.value)}
                  placeholder="e.g. 1500"
                />
              </div>

              <div className="mt-3">
                <Label htmlFor="description">Tell parents more (optional)</Label>
                <textarea
                  id="description"
                  value={description}
                  onChange={(e) => {
                    const words = e.target.value.split(/\s+/).filter(Boolean);
                    setDescription(
                      words.length > 500 ? words.slice(0, 500).join(" ") : e.target.value,
                    );
                  }}
                  placeholder="Subjects covered, your experience, batch timings, teaching style…"
                  rows={5}
                  disabled={slotsLeft <= 0}
                  className="mt-2 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground/70"
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  Up to 500 words ({description.split(/\s+/).filter(Boolean).length}/500) — shown on
                  this class's own page, below the price.
                </p>
              </div>

              <div className="mt-4">
                <Label>Your own photo (optional)</Label>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Upload a real photo — of you, your classroom, or your students — to use as this
                  class's listing photo instead of an auto-generated poster.
                </p>
                {ownPhoto ? (
                  <div className="mt-2 flex items-center gap-3">
                    <img
                      src={ownPhoto}
                      alt="Your uploaded photo"
                      className="h-16 w-16 rounded-lg object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setOwnPhoto(null)}
                      className="market-tap flex items-center gap-1 rounded-full bg-muted px-3 py-1.5 text-xs font-semibold text-muted-foreground"
                    >
                      <X className="h-3.5 w-3.5" /> Remove
                    </button>
                  </div>
                ) : (
                  <div className="mt-2 flex gap-2">
                    {(
                      [
                        { label: "Take photo", icon: Camera, capture: "environment" as const },
                        { label: "From gallery", icon: ImagePlus, capture: undefined },
                      ] as const
                    ).map(({ label, icon: Icon, capture }) => (
                      <label
                        key={label}
                        className="market-tap flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-muted px-3 py-2 text-xs font-semibold text-foreground"
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {label}
                        <input
                          type="file"
                          accept="image/*"
                          capture={capture}
                          className="hidden"
                          onChange={onOwnPhotoChosen}
                        />
                      </label>
                    ))}
                  </div>
                )}
              </div>

              {itemName.trim() && Number(price) > 0 && (
                <div className="mt-4">
                  <Label>Poster style</Label>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    {POSTER_TEMPLATES.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setPosterTemplate(t.id)}
                        className={`market-tap rounded-full px-4 py-1.5 text-xs font-semibold ${
                          posterTemplate === t.id
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                  <div id="tuition-poster-sheet" ref={posterRef} className="mt-3 w-full">
                    <TuitionPoster
                      template={posterTemplate}
                      data={{
                        shopName: (shop?.shop_name as string | undefined) ?? "",
                        itemName: itemName.trim(),
                        address: shopAddress,
                        phone: shopPhone,
                        price,
                        unit,
                        originalPrice,
                        currency: shopCurrency,
                      }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="market-tap mt-3 inline-flex items-center gap-2 rounded-full bg-muted px-4 py-2 text-xs font-semibold text-foreground print:hidden"
                  >
                    <Printer className="h-3.5 w-3.5" /> Print / save poster
                  </button>
                  <style>{`
                    @media print {
                      body * { visibility: hidden; }
                      #tuition-poster-sheet, #tuition-poster-sheet * { visibility: visible; }
                      #tuition-poster-sheet { position: fixed; inset: 0; margin: 0; max-width: none; width: 100%; height: 100%; }
                    }
                  `}</style>
                </div>
              )}
            </div>
          )}
          <Button
            type="submit"
            disabled={busy || slotsLeft <= 0}
            className="w-full rounded-full font-semibold"
          >
            {slotsLeft <= 0
              ? "Remove one to post a new one"
              : isCombo
                ? "Post offer"
                : "Add menu item"}
          </Button>
        </form>
      </div>

      <h2 className="font-display mt-6 mb-2 text-sm text-foreground">
        Specials &amp; offers — on your home page
      </h2>
      <div className="space-y-2">
        {activeCombos.map((o) => (
          <OfferRow
            key={o.id}
            offer={o}
            onRemove={() => remove(o.id)}
            onEditPhoto={() => setEditingOffer(o)}
          />
        ))}
        {activeCombos.length === 0 && (
          <div className="card-soft p-6 text-center text-sm text-muted-foreground">
            No specials yet — post one above or build a combo.
          </div>
        )}
      </div>

      {(activeMenuItems.length > 0 || menuSlotsLeft < MAX_MENU_ITEMS) && (
        <>
          <h2 className="font-display mt-6 mb-2 text-sm text-foreground">
            Menu — on your shop page only
          </h2>
          <div className="space-y-2">
            {activeMenuItems.map((o) => (
              <OfferRow
                key={o.id}
                offer={o}
                onRemove={() => remove(o.id)}
                onEditPhoto={() => setEditingOffer(o)}
              />
            ))}
          </div>
        </>
      )}
      <BarcodeScanner
        open={barcodeOpen}
        onOpenChange={setBarcodeOpen}
        onResolved={({ name, photo }) => {
          if (name) setItemName(name);
          if (photo) setBarcodePhotoUrl(photo);
          if (!name) {
            toast.error("Couldn't find that product — type the name yourself.");
          }
        }}
      />
      <ImageCropper
        open={editingOffer != null}
        imageUrl={editingOffer?.photo_url ?? null}
        onOpenChange={(v) => {
          if (!v && !photoBusy) setEditingOffer(null);
        }}
        onCropped={resizeOfferPhoto}
      />
      <ImageCropper
        open={barcodePhotoUrl != null}
        imageUrl={barcodePhotoUrl}
        onOpenChange={(v) => {
          if (!v && !barcodePhotoBusy) setBarcodePhotoUrl(null);
        }}
        onCropped={confirmBarcodePhoto}
      />
      <ImageCropper
        file={pendingOwnPhotoFile}
        open={ownPhotoCropOpen}
        onOpenChange={setOwnPhotoCropOpen}
        onCropped={(dataUrl) => {
          setOwnPhoto(dataUrl);
          setOwnPhotoCropOpen(false);
        }}
      />

      {roles.includes("admin") && (
        <Link to="/admin" className="market-tap card-soft mt-8 flex items-center gap-3 p-4">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
            <ShieldCheck className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">Admin dashboard</p>
            <p className="text-xs text-muted-foreground">Approvals, media, settings, and more</p>
          </div>
        </Link>
      )}
      <FeedbackBox />
    </AppShell>
  );
}

function OfferRow({
  offer: o,
  onRemove,
  onEditPhoto,
}: {
  offer: Offer;
  onRemove: () => void;
  onEditPhoto: () => void;
}) {
  return (
    <div className="card-soft p-4">
      <div className="flex items-center justify-between">
        <Link
          to="/market/offer/$id"
          params={{ id: o.id }}
          className="flex min-w-0 flex-1 items-center gap-3"
        >
          {o.photo_url ? (
            <img src={o.photo_url} alt="" className="h-9 w-9 shrink-0 rounded-full object-cover" />
          ) : (
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
              <Tag className="h-4 w-4" />
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{o.item_name}</p>
            <p className="text-xs text-muted-foreground">
              {getCategoryBySlug(o.category ?? "")?.label ?? "Uncategorized"} ·{" "}
              {fmtCurrency(o.price)}
              {o.unit ? `/${o.unit}` : ""} · {DURATION_LABEL[o.duration]}
              {o.support_code && (
                <>
                  {" "}
                  · <span className="font-mono">{o.support_code}</span>
                </>
              )}
            </p>
          </div>
        </Link>
        <button
          type="button"
          aria-label={`Remove ${o.item_name}`}
          onClick={onRemove}
          className="shrink-0 rounded-full p-2 text-muted-foreground hover:text-destructive"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
      {o.photo_url && (
        <button
          type="button"
          onClick={onEditPhoto}
          className="market-tap mt-2 flex items-center gap-1 text-xs font-semibold text-primary"
        >
          <Pencil className="h-3.5 w-3.5" /> Resize photo
        </button>
      )}
    </div>
  );
}
