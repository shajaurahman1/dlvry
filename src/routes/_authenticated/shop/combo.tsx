import { pageHead } from "@/lib/metadata";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/lib/auth";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createOffer, listMyOffers } from "@/lib/offers.functions";
import { fmtCurrency } from "@/lib/orders";
import { errorMessage } from "@/lib/utils";
import { resizeImageToDataUrl } from "@/lib/resize-image";
import { toast } from "sonner";
import { Camera, ImageOff, ImagePlus, Minus, Sparkles, X } from "lucide-react";

export const Route = createFileRoute("/_authenticated/shop/combo")({
  head: () =>
    pageHead(
      "Build a combo offer",
      "Tap together a few of your own menu items into one combo offer.",
      "/shop/combo",
      { noindex: true },
    ),
  component: ComboBuilderPage,
});

const MAX_COMBOS = 10;

interface MenuItem {
  id: string;
  item_name: string;
  photo_url: string | null;
  price: number;
  unit: string | null;
  is_combo: number;
  expires_at: string;
}

// Same lightweight FLIP-style flight used by the trial builder: clone the
// tapped item's image into a fixed-position overlay, animate it to the
// staging strip with the Web Animations API, then remove it.
function flyImage(
  source: HTMLElement,
  dest: HTMLElement,
  image: string | null,
  onLanded: () => void,
) {
  const from = source.getBoundingClientRect();
  const to = dest.getBoundingClientRect();
  const size = 56;
  const clone = document.createElement("div");
  clone.style.position = "fixed";
  clone.style.left = `${from.left + from.width / 2 - size / 2}px`;
  clone.style.top = `${from.top + from.height / 2 - size / 2}px`;
  clone.style.width = `${size}px`;
  clone.style.height = `${size}px`;
  clone.style.pointerEvents = "none";
  clone.style.zIndex = "80";
  clone.style.borderRadius = "12px";
  clone.style.overflow = "hidden";
  clone.style.filter = "drop-shadow(0 6px 10px rgba(0,0,0,0.25))";
  if (image) {
    clone.style.backgroundImage = `url(${image})`;
    clone.style.backgroundSize = "cover";
    clone.style.backgroundPosition = "center";
  } else {
    clone.style.background = "hsl(var(--primary) / 0.15)";
  }
  document.body.appendChild(clone);

  const dx = to.left + to.width / 2 - (from.left + from.width / 2);
  const dy = to.top + to.height / 2 - (from.top + from.height / 2);
  const arcLift = Math.min(160, Math.abs(dy) * 0.6 + 60);

  const anim = clone.animate(
    [
      { transform: "translate(0px, 0px) scale(1)", opacity: 1, offset: 0 },
      {
        transform: `translate(${dx * 0.5}px, ${dy * 0.5 - arcLift}px) scale(0.8)`,
        opacity: 1,
        offset: 0.55,
      },
      { transform: `translate(${dx}px, ${dy}px) scale(0.25)`, opacity: 0.4, offset: 1 },
    ],
    { duration: 560, easing: "cubic-bezier(.2,.7,.3,1)" },
  );
  anim.onfinish = () => {
    clone.remove();
    onLanded();
  };
}

function bounce(el: HTMLElement | null) {
  if (!el) return;
  el.animate([{ transform: "scale(1)" }, { transform: "scale(1.1)" }, { transform: "scale(1)" }], {
    duration: 300,
    easing: "ease-out",
  });
}

function ComboBuilderPage() {
  const { shop, roles, loading } = useAuth();
  const navigate = useNavigate();
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [comboCount, setComboCount] = useState(0);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [name, setName] = useState("");
  const [nameTouched, setNameTouched] = useState(false);
  const [price, setPrice] = useState("");
  const [priceTouched, setPriceTouched] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loadingItems, setLoadingItems] = useState(true);
  const cardImgRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const stagingRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (loading) return;
    if (!roles.includes("shopkeeper") && !roles.includes("admin")) navigate({ to: "/onboarding" });
  }, [roles, loading, navigate]);

  const load = useCallback(async () => {
    setLoadingItems(true);
    try {
      const res = (await listMyOffers()) as unknown as MenuItem[];
      const now = Date.now();
      const active = res.filter((o) => new Date(o.expires_at).getTime() > now);
      setMenuItems(active.filter((o) => !o.is_combo));
      setComboCount(active.filter((o) => o.is_combo).length);
    } finally {
      setLoadingItems(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const selected = useMemo(
    () => menuItems.filter((m) => (counts[m.id] ?? 0) > 0),
    [menuItems, counts],
  );
  const suggestedTotal = useMemo(
    () => selected.reduce((sum, m) => sum + m.price * (counts[m.id] ?? 0), 0),
    [selected, counts],
  );
  const suggestedName = useMemo(() => {
    if (selected.length === 0) return "";
    return selected
      .map((m) => {
        const n = counts[m.id] ?? 0;
        return n > 1 ? `${n}x ${m.item_name}` : m.item_name;
      })
      .join(" + ");
  }, [selected, counts]);

  const isEmpty = selected.length === 0;
  const comboSlotsLeft = MAX_COMBOS - comboCount;
  const displayName = nameTouched ? name : suggestedName;
  const displayPrice = priceTouched ? price : suggestedTotal > 0 ? String(suggestedTotal) : "";

  const addOne = (item: MenuItem) => {
    const sourceEl = cardImgRefs.current[item.id];
    const destEl = stagingRef.current;
    if (!sourceEl || !destEl) return;
    flyImage(sourceEl, destEl, item.photo_url, () => {
      setCounts((prev) => ({ ...prev, [item.id]: (prev[item.id] ?? 0) + 1 }));
      bounce(destEl);
    });
  };

  const removeOne = (item: MenuItem) => {
    setCounts((prev) => {
      const n = (prev[item.id] ?? 0) - 1;
      if (n <= 0) {
        const { [item.id]: _drop, ...rest } = prev;
        return rest;
      }
      return { ...prev, [item.id]: n };
    });
  };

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

  const publish = async () => {
    const priceNum = Number(displayPrice);
    if (isEmpty) {
      toast.error("Tap at least one item first");
      return;
    }
    if (!(priceNum > 0)) {
      toast.error("Set a combo price above 0");
      return;
    }
    if (comboSlotsLeft <= 0) {
      toast.error(
        `You already have ${MAX_COMBOS} active offers. Remove one before adding another.`,
      );
      return;
    }
    setBusy(true);
    try {
      await createOffer({
        data: {
          item_name: displayName.trim().slice(0, 80) || "Combo offer",
          price: priceNum,
          duration: "week",
          photo: photo ?? undefined,
          is_combo: true,
        },
      });
      toast.success("Combo offer published", {
        description: "It's now live on the home page.",
      });
      setCounts({});
      setName("");
      setNameTouched(false);
      setPrice("");
      setPriceTouched(false);
      setPhoto(null);
      void load();
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't publish this combo."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell title="Build a combo offer" subtitle={shop ? (shop.shop_name as string) : undefined}>
      <p className="text-sm text-muted-foreground">
        Tap your own menu items below to combine them into one combo, then set its price and publish
        — it goes live on the home page right away.
      </p>

      {/* Staging area — stays pinned so the flight destination doesn't move */}
      <div className="card-elevated sticky top-14 z-20 mt-4 space-y-3 bg-card/95 p-4 backdrop-blur">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <p className="text-xs font-semibold text-muted-foreground">
            {comboSlotsLeft} of {MAX_COMBOS} special slots free
          </p>
          {!isEmpty && (
            <button
              type="button"
              onClick={() => setCounts({})}
              className="market-tap text-xs font-semibold text-muted-foreground underline"
            >
              Clear
            </button>
          )}
        </div>

        <div
          ref={stagingRef}
          className="relative flex h-20 items-center gap-2 overflow-x-auto rounded-xl bg-muted/40 px-3"
        >
          {isEmpty && (
            <p className="text-xs text-muted-foreground">Tap an item below to start building</p>
          )}
          {selected.map((m) => (
            <div key={m.id} className="relative shrink-0">
              {m.photo_url ? (
                <img src={m.photo_url} alt="" className="h-12 w-12 rounded-lg object-cover" />
              ) : (
                <span className="grid h-12 w-12 place-items-center rounded-lg bg-primary/10 text-primary">
                  <Sparkles className="h-4 w-4" />
                </span>
              )}
              {(counts[m.id] ?? 0) > 1 && (
                <span className="absolute -right-1 -top-1 grid h-4 w-4 place-items-center rounded-full bg-primary text-[9px] font-black text-primary-foreground">
                  {counts[m.id]}
                </span>
              )}
            </div>
          ))}
        </div>

        <div>
          <Label htmlFor="combo_name">Combo name</Label>
          <Input
            id="combo_name"
            value={displayName}
            onChange={(e) => {
              setName(e.target.value);
              setNameTouched(true);
            }}
            placeholder="e.g. Family Feast"
            maxLength={80}
          />
        </div>
        <div>
          <Label htmlFor="combo_price">Combo price</Label>
          <Input
            id="combo_price"
            type="number"
            min={1}
            value={displayPrice}
            onChange={(e) => {
              setPrice(e.target.value);
              setPriceTouched(true);
            }}
            placeholder={suggestedTotal > 0 ? String(suggestedTotal) : "320"}
          />
          {suggestedTotal > 0 && (
            <p className="mt-1 text-xs text-muted-foreground">
              Items alone add up to {fmtCurrency(suggestedTotal)} — combos are usually priced a
              little below that.
            </p>
          )}
        </div>
        <div>
          <Label>Photo (optional)</Label>
          <div className="mt-1.5">
            {photo ? (
              <div className="relative h-20 w-20 overflow-hidden rounded-xl">
                <img src={photo} alt="" className="h-full w-full object-cover" />
                <button
                  type="button"
                  onClick={() => setPhoto(null)}
                  aria-label="Remove photo"
                  className="absolute right-1 top-1 grid h-5 w-5 place-items-center rounded-full bg-black/60 text-white"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                {(
                  [
                    { label: "Camera", icon: Camera, capture: "environment" as const },
                    { label: "Gallery", icon: ImagePlus, capture: undefined },
                  ] as const
                ).map(({ label, icon: Icon, capture }) => (
                  <label
                    key={label}
                    className="market-tap flex h-20 w-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-border bg-muted/40 text-muted-foreground"
                  >
                    <Icon className="h-4 w-4" />
                    <span className="text-[10px] font-medium">
                      {photoBusy ? "Loading…" : label}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      capture={capture}
                      className="hidden"
                      disabled={photoBusy}
                      onChange={pickPhoto}
                    />
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>

        <Button
          onClick={publish}
          disabled={busy || isEmpty || comboSlotsLeft <= 0}
          className="h-11 w-full rounded-full font-bold"
        >
          <Sparkles className="mr-1.5 h-4 w-4" />
          {comboSlotsLeft <= 0 ? "Remove an offer to publish" : "Publish combo offer"}
        </Button>
      </div>

      <section className="py-5">
        <h2 className="font-display mb-3 text-base text-foreground">Your menu items</h2>
        {loadingItems && <p className="text-sm text-muted-foreground">Loading…</p>}
        {!loadingItems && menuItems.length === 0 && (
          <div className="card-soft p-6 text-center text-sm text-muted-foreground">
            You don't have any menu items yet — scan your menu or add items from the offers page
            first.
          </div>
        )}
        {menuItems.length > 0 && (
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
            {menuItems.map((item) => {
              const n = counts[item.id] ?? 0;
              return (
                <div key={item.id} className="card-soft overflow-hidden p-2 text-center">
                  <button
                    type="button"
                    onClick={() => addOne(item)}
                    className="market-tap block w-full"
                    aria-label={`Add ${item.item_name}`}
                  >
                    <div
                      ref={(el) => {
                        cardImgRefs.current[item.id] = el;
                      }}
                      className="aspect-square w-full overflow-hidden rounded-xl"
                    >
                      {item.photo_url ? (
                        <img
                          src={item.photo_url}
                          alt={item.item_name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span className="grid h-full w-full place-items-center bg-primary/10 text-primary">
                          <ImageOff className="h-5 w-5" />
                        </span>
                      )}
                    </div>
                  </button>
                  <p className="mt-1.5 truncate text-xs font-bold text-foreground">
                    {item.item_name}
                  </p>
                  <p className="text-[10px] text-muted-foreground">{fmtCurrency(item.price)}</p>
                  <div className="mt-1.5 flex items-center justify-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => removeOne(item)}
                      disabled={n === 0}
                      className="market-tap grid h-6 w-6 place-items-center rounded-full bg-muted text-muted-foreground disabled:opacity-30"
                      aria-label={`Remove one ${item.item_name}`}
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="w-6 text-center text-xs font-semibold">{n || ""}</span>
                    <button
                      type="button"
                      onClick={() => addOne(item)}
                      className="market-tap grid h-6 w-6 place-items-center rounded-full bg-primary text-xs font-black text-primary-foreground"
                      aria-label={`Add one ${item.item_name}`}
                    >
                      +
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </AppShell>
  );
}
