import { useState } from "react";
import { adminFindOfferByCode, adminDeleteOfferByCode } from "@/lib/admin-offers.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { errorMessage } from "@/lib/utils";
import { fmtCurrency } from "@/lib/orders";

type Offer = Awaited<ReturnType<typeof adminFindOfferByCode>>;

/** Pull up one specific offer by its short support code (shown to the
 *  shopkeeper wherever their offer appears) and act on it directly — for
 *  handling a reported problem without hunting through every shop's listing. */
export function OfferLookupPanel() {
  const [code, setCode] = useState("");
  const [offer, setOffer] = useState<Offer>(null);
  const [searched, setSearched] = useState(false);
  const [busy, setBusy] = useState(false);

  const search = async () => {
    const trimmed = code.trim();
    if (!trimmed) return;
    setBusy(true);
    try {
      const result = await adminFindOfferByCode({ data: { code: trimmed } });
      setOffer(result);
      setSearched(true);
      if (!result) toast.error("No offer found with that code");
    } catch (err) {
      toast.error(errorMessage(err, "Search failed"));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!offer) return;
    if (
      !window.confirm(`Delete "${offer.item_name}" from ${offer.shop_name}? This can't be undone.`)
    ) {
      return;
    }
    setBusy(true);
    try {
      await adminDeleteOfferByCode({ data: { code: offer.support_code as string } });
      toast.success("Offer deleted");
      setOffer(null);
      setCode("");
      setSearched(false);
    } catch (err) {
      toast.error(errorMessage(err, "Failed to delete"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <Input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          onKeyDown={(e) => e.key === "Enter" && search()}
          placeholder="Offer code, e.g. A3F9K2"
          className="uppercase"
        />
        <Button onClick={search} disabled={busy || !code.trim()} className="rounded-full">
          Find
        </Button>
      </div>

      {searched && !offer && (
        <p className="rounded-xl bg-muted/40 px-4 py-6 text-center text-sm text-muted-foreground">
          No offer found with that code.
        </p>
      )}

      {offer && (
        <div className="card-soft space-y-3 p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-semibold">{offer.item_name as string}</p>
              <p className="text-xs text-muted-foreground">
                {offer.shop_name as string} · {offer.shop_category as string}
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs font-mono font-semibold">
              {offer.support_code as string}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
            <span className="text-muted-foreground">Price</span>
            <span className="font-medium">
              {fmtCurrency(Number(offer.price), offer.currency as string | null)}
              {offer.unit ? ` / ${offer.unit as string}` : ""}
            </span>
            <span className="text-muted-foreground">Duration</span>
            <span className="font-medium capitalize">{offer.duration as string}</span>
            <span className="text-muted-foreground">Posted</span>
            <span className="font-medium">{offer.posted_at as string}</span>
            <span className="text-muted-foreground">Expires</span>
            <span className="font-medium">{offer.expires_at as string}</span>
            <span className="text-muted-foreground">Shop phone</span>
            <span className="font-medium">{(offer.shop_phone as string | null) ?? "—"}</span>
          </div>
          {offer.photo_url && (
            <img
              src={offer.photo_url as string}
              alt=""
              className="h-24 w-24 rounded-lg border border-border object-cover"
            />
          )}
          <Button
            variant="destructive"
            onClick={remove}
            disabled={busy}
            className="w-full rounded-full"
          >
            Delete this offer
          </Button>
        </div>
      )}
    </div>
  );
}
