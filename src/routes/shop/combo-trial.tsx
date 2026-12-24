import { pageHead } from "@/lib/metadata";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import { DlvryLogo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { ArrowLeft, Minus, Sparkles } from "lucide-react";

import drumstick from "@/assets/combo/drumstick.webp";
import thigh from "@/assets/combo/thigh.webp";
import wing from "@/assets/combo/wing.webp";
import breast from "@/assets/combo/breast.webp";
import tender from "@/assets/combo/tender.webp";
import nuggets from "@/assets/combo/nuggets.webp";
import popcorn from "@/assets/combo/popcorn.webp";
import burger from "@/assets/combo/burger.webp";
import wrap from "@/assets/combo/wrap.webp";
import bucketOpen from "@/assets/combo/bucket-open.webp";
import friesBox from "@/assets/combo/fries-box.webp";
import onionRings from "@/assets/combo/onion-rings.webp";
import coleslaw from "@/assets/combo/coleslaw.webp";
import roll from "@/assets/combo/roll.webp";
import gravy from "@/assets/combo/gravy.webp";
import ketchup from "@/assets/combo/ketchup.webp";
import mayo from "@/assets/combo/mayo.webp";
import pickles from "@/assets/combo/pickles.webp";
import colaCup from "@/assets/combo/cola-cup.webp";
import spriteCup from "@/assets/combo/sprite-cup.webp";
import waterBottle from "@/assets/combo/water-bottle.webp";

export const Route = createFileRoute("/shop/combo-trial")({
  head: () =>
    pageHead(
      "Combo builder (trial)",
      "Tap items to build a fried-chicken combo, watch them fly into the bucket, fries box, and drinks.",
      "/shop/combo-trial",
    ),
  component: ComboTrialPage,
});

type Zone = "bucket" | "main" | "side" | "drink";

interface CatalogItem {
  id: string;
  name: string;
  image: string;
  zone: Zone;
  price: number;
}

// Placeholder per-unit prices for this trial only — a real combo would price
// off the shop's own posted offers, not a hardcoded catalog like this.
const CATALOG: CatalogItem[] = [
  { id: "drumstick", name: "Drumstick", image: drumstick, zone: "bucket", price: 45 },
  { id: "thigh", name: "Thigh", image: thigh, zone: "bucket", price: 50 },
  { id: "wing", name: "Wing", image: wing, zone: "bucket", price: 35 },
  { id: "breast", name: "Breast", image: breast, zone: "bucket", price: 60 },
  { id: "tender", name: "Tender", image: tender, zone: "bucket", price: 40 },
  { id: "nuggets", name: "Nuggets (6pc)", image: nuggets, zone: "bucket", price: 70 },
  { id: "popcorn", name: "Popcorn", image: popcorn, zone: "bucket", price: 65 },
  { id: "burger", name: "Chicken burger", image: burger, zone: "main", price: 99 },
  { id: "wrap", name: "Chicken wrap", image: wrap, zone: "main", price: 89 },
  { id: "fries", name: "French fries", image: friesBox, zone: "side", price: 59 },
  { id: "onion-rings", name: "Onion rings", image: onionRings, zone: "side", price: 69 },
  { id: "coleslaw", name: "Coleslaw", image: coleslaw, zone: "side", price: 39 },
  { id: "roll", name: "Dinner roll", image: roll, zone: "side", price: 25 },
  { id: "gravy", name: "Gravy dip", image: gravy, zone: "side", price: 20 },
  { id: "ketchup", name: "Ketchup", image: ketchup, zone: "side", price: 10 },
  { id: "mayo", name: "Garlic mayo", image: mayo, zone: "side", price: 15 },
  { id: "pickles", name: "Pickles", image: pickles, zone: "side", price: 15 },
  { id: "cola", name: "Cola", image: colaCup, zone: "drink", price: 49 },
  { id: "sprite", name: "Sprite", image: spriteCup, zone: "drink", price: 49 },
  { id: "water", name: "Water bottle", image: waterBottle, zone: "drink", price: 20 },
];

const ZONE_LABEL: Record<Zone, string> = {
  bucket: "Bucket",
  main: "Mains",
  side: "Sides",
  drink: "Drinks",
};

// Where an item lands in the single composed combo photo: the bucket and
// fries box are their own destination images, everything else joins a
// small cluster of its own item photos beside them.
type Slot = "bucket" | "fries" | "main" | "side" | "drink";

function slotFor(item: CatalogItem): Slot {
  if (item.zone === "bucket") return "bucket";
  if (item.zone === "side") return item.id === "fries" ? "fries" : "side";
  return item.zone;
}

function buildComboName(counts: Record<string, number>): string {
  const parts: string[] = [];
  const bucketTotal = CATALOG.filter((c) => c.zone === "bucket").reduce(
    (sum, c) => sum + (counts[c.id] ?? 0),
    0,
  );
  if (bucketTotal > 0) parts.push(`${bucketTotal}pc Chicken Bucket`);
  for (const c of CATALOG.filter((c) => c.zone === "main")) {
    const n = counts[c.id] ?? 0;
    if (n > 0) parts.push(n > 1 ? `${n}x ${c.name}` : c.name);
  }
  const sides = CATALOG.filter((c) => c.zone === "side" && (counts[c.id] ?? 0) > 0);
  if (sides.length > 0) parts.push(sides.map((c) => c.name).join(", "));
  for (const c of CATALOG.filter((c) => c.zone === "drink")) {
    const n = counts[c.id] ?? 0;
    if (n > 0) parts.push(n > 1 ? `${n}x ${c.name}` : c.name);
  }
  return parts.length > 0 ? parts.join(" + ") : "Build your combo";
}

// A lightweight FLIP-style flight: clone the tapped item's image into a
// fixed-position overlay at its current screen rect, then animate it to the
// destination zone's rect with the Web Animations API — no extra animation
// library needed for one clone that always gets removed on finish.
function flyImage(source: HTMLElement, dest: HTMLElement, image: string, onLanded: () => void) {
  const from = source.getBoundingClientRect();
  const to = dest.getBoundingClientRect();
  const size = 56;
  const clone = document.createElement("img");
  clone.src = image;
  clone.style.position = "fixed";
  clone.style.left = `${from.left + from.width / 2 - size / 2}px`;
  clone.style.top = `${from.top + from.height / 2 - size / 2}px`;
  clone.style.width = `${size}px`;
  clone.style.height = `${size}px`;
  clone.style.objectFit = "contain";
  clone.style.borderRadius = "12px";
  clone.style.pointerEvents = "none";
  clone.style.zIndex = "80";
  clone.style.filter = "drop-shadow(0 6px 10px rgba(0,0,0,0.25))";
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
    { duration: 620, easing: "cubic-bezier(.2,.7,.3,1)" },
  );
  anim.onfinish = () => {
    clone.remove();
    onLanded();
  };
}

function bounce(el: HTMLElement | null) {
  if (!el) return;
  el.animate([{ transform: "scale(1)" }, { transform: "scale(1.12)" }, { transform: "scale(1)" }], {
    duration: 320,
    easing: "ease-out",
  });
}

function ComboTrialPage() {
  const [counts, setCounts] = useState<Record<string, number>>({});
  const cardImgRefs = useRef<Record<string, HTMLImageElement | null>>({});
  const slotRefs = useRef<Record<Slot, HTMLDivElement | null>>({
    bucket: null,
    fries: null,
    main: null,
    side: null,
    drink: null,
  });
  const [entering, setEntering] = useState<Partial<Record<"bucket" | "fries", boolean>>>({});

  const total = useMemo(
    () => CATALOG.reduce((sum, c) => sum + (counts[c.id] ?? 0) * c.price, 0),
    [counts],
  );
  const comboName = useMemo(() => buildComboName(counts), [counts]);
  const isEmpty = total === 0;

  const slotTotals = useMemo(() => {
    const totals: Record<Slot, number> = { bucket: 0, fries: 0, main: 0, side: 0, drink: 0 };
    for (const c of CATALOG) totals[slotFor(c)] += counts[c.id] ?? 0;
    return totals;
  }, [counts]);

  const flyToSlot = (item: CatalogItem, onLanded: () => void) => {
    const sourceEl = cardImgRefs.current[item.id];
    const slot = slotFor(item);
    const destEl = slotRefs.current[slot];
    if (!sourceEl || !destEl) return;

    // The bucket and fries box are each a single destination image, so the
    // first item for that slot makes the (still-empty-looking) box appear
    // before anything flies in — otherwise there's nowhere visible to land.
    if ((slot === "bucket" || slot === "fries") && slotTotals[slot] === 0) {
      setEntering((prev) => ({ ...prev, [slot]: true }));
      window.setTimeout(() => {
        setEntering((prev) => ({ ...prev, [slot]: false }));
        flyImage(sourceEl, destEl, item.image, onLanded);
      }, 220);
    } else {
      flyImage(sourceEl, destEl, item.image, onLanded);
    }
  };

  const addOne = (item: CatalogItem) => {
    flyToSlot(item, () => {
      setCounts((prev) => ({ ...prev, [item.id]: (prev[item.id] ?? 0) + 1 }));
      bounce(slotRefs.current[slotFor(item)]);
    });
  };

  const removeOne = (item: CatalogItem) => {
    setCounts((prev) => {
      const n = (prev[item.id] ?? 0) - 1;
      if (n <= 0) {
        const { [item.id]: _drop, ...rest } = prev;
        return rest;
      }
      return { ...prev, [item.id]: n };
    });
  };

  const setExact = (item: CatalogItem, next: number) => {
    const n = Math.max(0, Math.min(99, Math.floor(next) || 0));
    const current = counts[item.id] ?? 0;
    if (n === current) return;
    if (n > current) {
      flyToSlot(item, () => {
        setCounts((prev) => ({ ...prev, [item.id]: n }));
        bounce(slotRefs.current[slotFor(item)]);
      });
      return;
    }
    setCounts((prev) => ({ ...prev, [item.id]: n }));
  };

  const reset = () => setCounts({});

  const publish = () => {
    if (isEmpty) {
      toast.error("Add at least one item first");
      return;
    }
    toast.success("Combo ready", {
      description: `"${comboName}" — ₹${total}. This is a preview only; nothing was posted yet.`,
    });
  };

  const clusterItems = (zone: Zone, excludeId?: string) =>
    CATALOG.filter((c) => c.zone === zone && c.id !== excludeId && (counts[c.id] ?? 0) > 0);
  const mainItems = clusterItems("main");
  const sideExtraItems = clusterItems("side", "fries");
  const drinkItems = clusterItems("drink");
  const friesItem = CATALOG.find((c) => c.id === "fries")!;

  return (
    <div className="min-h-screen bg-background pb-shell">
      <header className="sticky top-0 z-40 bg-navy">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-5 py-3">
          <Link to="/" className="flex items-center gap-2">
            <DlvryLogo className="text-base" tone="light" />
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 pt-6">
        <Link
          to="/"
          className="market-tap inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back home
        </Link>

        <div className="mt-3">
          <h1 className="font-display text-2xl text-foreground">Combo offer builder</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Trial — tap an item below and watch it fly up into the combo. Nothing here is posted
            publicly yet.
          </p>
        </div>

        {/* Build area — stays pinned so the flight destinations don't move */}
        <div className="card-elevated sticky top-14 z-20 mt-4 space-y-3 bg-card/95 p-4 backdrop-blur">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-foreground">{comboName}</p>
              <p className="text-xs text-muted-foreground">
                {isEmpty ? "Tap items below to start" : `₹${total}`}
              </p>
            </div>
            {!isEmpty && (
              <button
                type="button"
                onClick={reset}
                className="market-tap text-xs font-semibold text-muted-foreground underline"
              >
                Clear
              </button>
            )}
          </div>

          {/* One composed combo photo: bucket in the middle, fries and
              drinks flanking it, anything else riding along the outside. */}
          <div className="relative flex h-32 items-end justify-center gap-2 overflow-x-auto px-1 pb-1 sm:h-36 sm:gap-3">
            {!isEmpty && (
              <div className="pointer-events-none absolute inset-x-8 bottom-0 h-3 rounded-full bg-black/10 blur-md" />
            )}
            {isEmpty && (
              <p className="absolute inset-0 flex items-center justify-center text-center text-xs text-muted-foreground">
                Tap an item below to start building
              </p>
            )}

            <div
              ref={(el) => {
                slotRefs.current.main = el;
              }}
              className="flex shrink-0 items-end gap-1"
            >
              {mainItems.map((c) => (
                <div key={c.id} className="relative shrink-0">
                  <img
                    src={c.image}
                    alt=""
                    className="h-12 w-12 object-contain drop-shadow-md sm:h-14 sm:w-14"
                  />
                  {(counts[c.id] ?? 0) > 1 && (
                    <span className="absolute -right-1 -top-1 grid h-4 w-4 place-items-center rounded-full bg-primary text-[9px] font-black text-primary-foreground">
                      {counts[c.id]}
                    </span>
                  )}
                </div>
              ))}
            </div>

            <div
              ref={(el) => {
                slotRefs.current.side = el;
              }}
              className="flex shrink-0 items-end gap-1"
            >
              {sideExtraItems.map((c) => (
                <div key={c.id} className="relative shrink-0">
                  <img
                    src={c.image}
                    alt=""
                    className="h-10 w-10 object-contain drop-shadow-md sm:h-12 sm:w-12"
                  />
                  {(counts[c.id] ?? 0) > 1 && (
                    <span className="absolute -right-1 -top-1 grid h-4 w-4 place-items-center rounded-full bg-primary text-[9px] font-black text-primary-foreground">
                      {counts[c.id]}
                    </span>
                  )}
                </div>
              ))}
            </div>

            <div
              ref={(el) => {
                slotRefs.current.fries = el;
              }}
              className="grid shrink-0 place-items-end"
            >
              {(slotTotals.fries > 0 || entering.fries) && (
                <img
                  src={friesItem.image}
                  alt=""
                  className={`h-16 w-16 object-contain drop-shadow-lg transition-all duration-200 sm:h-20 sm:w-20 ${
                    entering.fries ? "scale-50 opacity-0" : "scale-100 opacity-100"
                  }`}
                />
              )}
            </div>

            <div
              ref={(el) => {
                slotRefs.current.bucket = el;
              }}
              className="relative grid shrink-0 place-items-end"
            >
              {(slotTotals.bucket > 0 || entering.bucket) && (
                <>
                  <img
                    src={bucketOpen}
                    alt=""
                    className={`h-24 w-24 object-contain drop-shadow-xl transition-all duration-200 sm:h-28 sm:w-28 ${
                      entering.bucket ? "scale-50 opacity-0" : "scale-100 opacity-100"
                    }`}
                  />
                  {slotTotals.bucket > 0 && (
                    <span className="absolute -right-1 top-0 rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-black text-primary-foreground shadow">
                      {slotTotals.bucket}pc
                    </span>
                  )}
                </>
              )}
            </div>

            <div
              ref={(el) => {
                slotRefs.current.drink = el;
              }}
              className="flex shrink-0 items-end gap-1"
            >
              {drinkItems.map((c) => (
                <div key={c.id} className="relative shrink-0">
                  <img
                    src={c.image}
                    alt=""
                    className="h-14 w-14 object-contain drop-shadow-md sm:h-16 sm:w-16"
                  />
                  {(counts[c.id] ?? 0) > 1 && (
                    <span className="absolute -right-1 -top-1 grid h-4 w-4 place-items-center rounded-full bg-primary text-[9px] font-black text-primary-foreground">
                      {counts[c.id]}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          <Button
            onClick={publish}
            disabled={isEmpty}
            className="h-11 w-full rounded-full font-bold"
          >
            <Sparkles className="mr-1.5 h-4 w-4" /> Publish combo offer
          </Button>
        </div>

        {/* Catalog */}
        {(["bucket", "main", "side", "drink"] as const).map((zone) => (
          <section key={zone} className="py-5">
            <h2 className="font-display mb-3 text-base text-foreground">{ZONE_LABEL[zone]}</h2>
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
              {CATALOG.filter((c) => c.zone === zone).map((item) => {
                const n = counts[item.id] ?? 0;
                return (
                  <div key={item.id} className="card-soft overflow-hidden p-2 text-center">
                    <button
                      type="button"
                      onClick={() => addOne(item)}
                      className="market-tap block w-full"
                      aria-label={`Add ${item.name}`}
                    >
                      <img
                        ref={(el) => {
                          cardImgRefs.current[item.id] = el;
                        }}
                        src={item.image}
                        alt={item.name}
                        className="aspect-square w-full rounded-xl object-cover"
                      />
                    </button>
                    <p className="mt-1.5 truncate text-xs font-bold text-foreground">{item.name}</p>
                    <p className="text-[10px] text-muted-foreground">₹{item.price}</p>
                    <div className="mt-1.5 flex items-center justify-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => removeOne(item)}
                        disabled={n === 0}
                        className="market-tap grid h-6 w-6 place-items-center rounded-full bg-muted text-muted-foreground disabled:opacity-30"
                        aria-label={`Remove one ${item.name}`}
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <Input
                        type="number"
                        min={0}
                        max={99}
                        value={n}
                        onChange={(e) => setExact(item, Number(e.target.value))}
                        className="h-6 w-12 rounded-full px-1 text-center text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => addOne(item)}
                        className="market-tap grid h-6 w-6 place-items-center rounded-full bg-primary text-xs font-black text-primary-foreground"
                        aria-label={`Add one ${item.name}`}
                      >
                        +
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </main>
    </div>
  );
}
