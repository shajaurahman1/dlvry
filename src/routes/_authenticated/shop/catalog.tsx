import { pageHead } from "@/lib/metadata";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth";
import { AppShell } from "@/components/app-shell";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { listMyCatalog, toggleCatalogItem, removeCatalogItem } from "@/lib/shop-catalog.functions";
import { CUISINE_STOCK_PHOTOS, type StockPhoto } from "@/lib/stock-photos";
import { PRODUCT_STOCK_PHOTOS } from "@/lib/product-photos";
import { GENERIC_STOCK_PHOTOS } from "@/lib/menu-stock-photos";
import { getStockPhotoExtras } from "@/lib/admin-media.functions";
import { errorMessage } from "@/lib/utils";
import { toast } from "sonner";
import { Check, ArrowLeft, Plus } from "lucide-react";

export const Route = createFileRoute("/_authenticated/shop/catalog")({
  head: () =>
    pageHead("My items", "Pick the items your shop carries.", "/shop/catalog", { noindex: true }),
  component: CatalogBuilder,
});

function CatalogBuilder() {
  const { shop } = useAuth();
  const cuisine = (shop?.cuisine as string | undefined) ?? null;
  const shopCategory = (shop?.shop_category as string | undefined) ?? "";

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [extras, setExtras] = useState<StockPhoto[]>([]);
  const [customName, setCustomName] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    void listMyCatalog().then((rows) => setSelected(new Set(rows.map((r) => r.item_name))));
  }, []);

  const kind = cuisine ? "cuisine" : shopCategory ? "category" : null;
  const groupKey = cuisine ?? shopCategory ?? null;

  useEffect(() => {
    if (!kind || !groupKey) {
      setExtras([]);
      return;
    }
    void getStockPhotoExtras({ data: { kind, group_key: groupKey } }).then(setExtras);
  }, [kind, groupKey]);

  const scopedPhotos: StockPhoto[] = useMemo(() => {
    const base = cuisine
      ? (CUISINE_STOCK_PHOTOS[cuisine] ?? [])
      : (PRODUCT_STOCK_PHOTOS[shopCategory] ?? []);
    return [...base, ...extras];
  }, [cuisine, shopCategory, extras]);

  const allPhotos = useMemo(() => [...scopedPhotos, ...GENERIC_STOCK_PHOTOS], [scopedPhotos]);

  const toggle = async (p: StockPhoto) => {
    setBusy(p.label);
    const wasSelected = selected.has(p.label);
    setSelected((cur) => {
      const next = new Set(cur);
      if (wasSelected) next.delete(p.label);
      else next.add(p.label);
      return next;
    });
    try {
      await toggleCatalogItem({ data: { item_name: p.label, photo_url: p.path } });
    } catch (err) {
      setSelected((cur) => {
        const next = new Set(cur);
        if (wasSelected) next.add(p.label);
        else next.delete(p.label);
        return next;
      });
      toast.error(errorMessage(err, "Couldn't update your items"));
    } finally {
      setBusy(null);
    }
  };

  const addCustom = async () => {
    const name = customName.trim();
    if (!name) return;
    setBusy(name);
    try {
      await toggleCatalogItem({ data: { item_name: name, photo_url: null } });
      setSelected((cur) => new Set(cur).add(name));
      setCustomName("");
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't add that item"));
    } finally {
      setBusy(null);
    }
  };

  return (
    <AppShell title="My items" subtitle="Pick what you sell">
      <Link
        to="/shop/settings"
        className="market-tap mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to shop settings
      </Link>
      <p className="mb-5 text-sm text-muted-foreground">
        Tap everything you carry — next time you post an offer, just tap one of these instead of
        typing the name again.
      </p>

      {allPhotos.length === 0 ? (
        <div className="card-soft p-6 text-center text-sm text-muted-foreground">
          No curated photos for your shop type yet — add items with your own name below instead.
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
          {allPhotos.map((p) => {
            const isSelected = selected.has(p.label);
            return (
              <button
                key={p.path}
                type="button"
                disabled={busy === p.label}
                onClick={() => toggle(p)}
                className="market-tap flex flex-col items-center gap-1"
              >
                <div
                  className={`relative h-16 w-16 overflow-hidden rounded-lg border-2 ${
                    isSelected ? "border-primary" : "border-border"
                  }`}
                >
                  <img src={p.path} alt={p.label} className="h-full w-full object-cover" />
                  {isSelected && (
                    <span className="absolute inset-0 flex items-center justify-center bg-primary/40">
                      <Check className="h-6 w-6 text-white" strokeWidth={3} />
                    </span>
                  )}
                </div>
                <span className="truncate text-[10px] text-muted-foreground">{p.label}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="card-soft mt-6 p-4">
        <p className="text-sm font-semibold">Don't see it? Add your own</p>
        <div className="mt-2 flex gap-2">
          <Input
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            placeholder="e.g. Basmati rice"
            maxLength={80}
          />
          <Button type="button" onClick={addCustom} disabled={!customName.trim() || !!busy}>
            <Plus className="h-4 w-4" />
          </Button>
        </div>
        {[...selected]
          .filter((name) => !allPhotos.some((p) => p.label === name))
          .map((name) => (
            <div key={name} className="mt-2 flex items-center justify-between gap-2 text-sm">
              <span>{name}</span>
              <button
                type="button"
                className="text-xs text-muted-foreground hover:text-destructive"
                onClick={async () => {
                  const rows = await listMyCatalog();
                  const row = rows.find((r) => r.item_name === name);
                  if (row) await removeCatalogItem({ data: { id: row.id } });
                  setSelected((cur) => {
                    const next = new Set(cur);
                    next.delete(name);
                    return next;
                  });
                }}
              >
                Remove
              </button>
            </div>
          ))}
      </div>
    </AppShell>
  );
}
