import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ImagePlus, Search, X } from "lucide-react";
import { CUISINE_STOCK_PHOTOS, type StockPhoto } from "@/lib/stock-photos";
import { GENERIC_STOCK_PHOTOS } from "@/lib/menu-stock-photos";
import { getCuisineBySlug } from "@/lib/cuisines";
import { PRODUCT_STOCK_PHOTOS } from "@/lib/product-photos";
import { getShopCategoryOption } from "@/lib/market-categories";
import { getStockPhotoExtras } from "@/lib/admin-media.functions";

/** The only way a shopkeeper illustrates an offer — a small, curated set of
 *  photos scoped to their own shop's cuisine (see cuisines.ts) for a
 *  restaurant/bakery, or to their shop_category (see product-photos.ts) for
 *  a fish/chicken shop — never a free-form upload or one giant gallery of
 *  unrelated photos. A shop with neither set just sees the small generic set. */
export function StockPhotoPicker({
  cuisine,
  shopCategory,
  value,
  onChange,
  onPickLabel,
}: {
  cuisine?: string | null;
  shopCategory?: string | null;
  value: string | null;
  onChange: (path: string | null) => void;
  /** Called with the photo's own label when a labeled catalog item is
   *  picked — lets a caller auto-fill an item-name field (e.g. the grocery
   *  catalog, where the photo and the product name are the same thing). */
  onPickLabel?: (label: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [extras, setExtras] = useState<StockPhoto[]>([]);
  const [query, setQuery] = useState("");
  const cuisinePhotos: StockPhoto[] = cuisine ? (CUISINE_STOCK_PHOTOS[cuisine] ?? []) : [];
  const cuisineLabel = cuisine ? getCuisineBySlug(cuisine)?.label : undefined;
  const productPhotos: StockPhoto[] = shopCategory
    ? (PRODUCT_STOCK_PHOTOS[shopCategory] ?? [])
    : [];
  const productLabel = shopCategory ? getShopCategoryOption(shopCategory)?.label : undefined;

  // A shop is either a restaurant/bakery (cuisine-scoped) or a fish/chicken
  // shop (category-scoped product photos) — never both — so just pick
  // whichever one actually has photos to show as the top, scoped group.
  const kind = cuisine ? "cuisine" : shopCategory ? "category" : null;
  const groupKey = cuisine ?? shopCategory ?? null;
  const scopedPhotos = [...(cuisine ? cuisinePhotos : productPhotos), ...extras];
  const scopedLabel = cuisine ? cuisineLabel : productLabel;

  // Photos an admin has added since this shop last loaded — layered on top
  // of the code-bundled set, same group. Only fetched once the picker is
  // actually opened, not on every page load.
  useEffect(() => {
    if (!open || !kind || !groupKey) {
      setExtras([]);
      return;
    }
    let cancelled = false;
    void getStockPhotoExtras({ data: { kind, group_key: groupKey } }).then((rows) => {
      if (!cancelled) setExtras(rows);
    });
    return () => {
      cancelled = true;
    };
  }, [open, kind, groupKey]);

  const pick = (path: string, label?: string) => {
    onChange(path);
    if (label) onPickLabel?.(label);
    setOpen(false);
    setQuery("");
  };

  const allPhotos = [...scopedPhotos, ...GENERIC_STOCK_PHOTOS];
  const searchResults =
    query.trim().length > 0
      ? allPhotos.filter((p) => p.label.toLowerCase().includes(query.trim().toLowerCase()))
      : null;

  return (
    <div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <button
            type="button"
            className="market-tap flex h-20 w-20 flex-col items-center justify-center gap-1 overflow-hidden rounded-xl border border-dashed border-border bg-muted/40 text-muted-foreground"
          >
            {value ? (
              <img src={value} alt="" className="h-full w-full object-cover" />
            ) : (
              <>
                <ImagePlus className="h-5 w-5" />
                <span className="text-[10px] font-medium">Choose photo</span>
              </>
            )}
          </button>
        </DialogTrigger>
        <DialogContent className="max-h-[80vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Choose a photo</DialogTitle>
          </DialogHeader>
          {value && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full justify-center gap-1.5"
              onClick={() => {
                onChange(null);
                setOpen(false);
              }}
            >
              <X className="h-3.5 w-3.5" /> No photo
            </Button>
          )}
          {allPhotos.length > 8 && (
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search photos…"
                className="pl-9"
              />
            </div>
          )}
          {searchResults ? (
            searchResults.length > 0 ? (
              <PhotoGrid photos={searchResults} onPick={pick} />
            ) : (
              <p className="text-xs text-muted-foreground">No photos match "{query}".</p>
            )
          ) : (
            <>
              {scopedPhotos.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-semibold text-muted-foreground">{scopedLabel}</p>
                  <PhotoGrid photos={scopedPhotos} onPick={pick} />
                </div>
              )}
              <div>
                {scopedPhotos.length > 0 && (
                  <p className="mb-2 text-xs font-semibold text-muted-foreground">General</p>
                )}
                <PhotoGrid photos={GENERIC_STOCK_PHOTOS} onPick={pick} />
              </div>
              {scopedPhotos.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  Restaurants and bakeries can set a cuisine, and fish/chicken/grocery shops get
                  their own product photos — both in Shop settings — to see more photos matched to
                  what you sell.
                </p>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function PhotoGrid({
  photos,
  onPick,
}: {
  photos: StockPhoto[];
  onPick: (path: string, label?: string) => void;
}) {
  return (
    <div className="grid grid-cols-4 gap-2">
      {photos.map((p) => (
        <button
          key={p.path}
          type="button"
          onClick={() => onPick(p.path, p.label)}
          className="market-tap flex flex-col items-center gap-1"
        >
          <div className="h-16 w-16 overflow-hidden rounded-lg border border-border">
            <img src={p.path} alt={p.label} className="h-full w-full object-cover" />
          </div>
          <span className="truncate text-[10px] text-muted-foreground">{p.label}</span>
        </button>
      ))}
    </div>
  );
}
