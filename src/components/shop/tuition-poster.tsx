import { MapPin, Phone } from "lucide-react";
import { fmtCurrency } from "@/lib/orders";

export interface PosterData {
  shopName: string;
  itemName: string;
  address: string;
  phone: string;
  price: string;
  unit: string;
  originalPrice: string;
  currency: string;
  photo: string;
}

export type PosterTemplateId = "bold" | "gradient" | "classic";

export const POSTER_TEMPLATES: { id: PosterTemplateId; label: string }[] = [
  { id: "bold", label: "Bold" },
  { id: "gradient", label: "Gradient" },
  { id: "classic", label: "Classic" },
];

function hasDiscount(data: PosterData) {
  return Boolean(data.originalPrice.trim()) && Number(data.originalPrice) > Number(data.price);
}

function PriceBlock({ data, className }: { data: PosterData; className?: string }) {
  return (
    <div className={className}>
      {hasDiscount(data) && (
        <p className="text-sm font-semibold opacity-60 line-through">
          {fmtCurrency(data.originalPrice, data.currency)}
        </p>
      )}
      <p className="text-4xl leading-none font-black">
        {fmtCurrency(data.price, data.currency)}
        {data.unit ? <span className="text-lg font-bold">/{data.unit}</span> : null}
      </p>
    </div>
  );
}

function BoldBanner({ data }: { data: PosterData }) {
  return (
    <div className="overflow-hidden rounded-3xl bg-navy text-center shadow-sm">
      <div className="relative">
        <img src={data.photo} alt="" className="h-44 w-full object-cover" />
        {hasDiscount(data) && (
          <span className="absolute top-3 right-3 rotate-6 rounded-full bg-destructive px-3 py-1 text-xs font-black text-destructive-foreground shadow">
            OFFER
          </span>
        )}
      </div>
      <div className="bg-primary px-4 py-1.5">
        <p className="truncate text-xs font-black tracking-wide text-primary-foreground uppercase">
          {data.shopName}
        </p>
      </div>
      <div className="px-6 py-5">
        <h3 className="font-display text-2xl text-white">{data.itemName}</h3>
        <PriceBlock data={data} className="mt-4 text-white" />
      </div>
      <div className="space-y-1 bg-navy-light px-6 py-4 text-left">
        {data.address && (
          <p className="flex items-center gap-1.5 text-xs text-white/80">
            <MapPin className="h-3 w-3 shrink-0" /> {data.address}
          </p>
        )}
        {data.phone && (
          <p className="flex items-center gap-1.5 text-xs text-white/80">
            <Phone className="h-3 w-3 shrink-0" /> {data.phone}
          </p>
        )}
      </div>
    </div>
  );
}

function GradientHero({ data }: { data: PosterData }) {
  return (
    <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-primary via-primary to-warning p-6 text-center shadow-sm">
      <div className="mx-auto h-28 w-28 overflow-hidden rounded-full border-4 border-white shadow-md">
        <img src={data.photo} alt="" className="h-full w-full object-cover" />
      </div>
      <p className="mt-3 text-xs font-black tracking-widest text-primary-foreground/80 uppercase">
        {data.shopName}
      </p>
      <h3 className="font-display mt-1 text-3xl leading-tight text-primary-foreground">
        {data.itemName}
      </h3>
      <div className="mx-auto mt-4 inline-block rounded-2xl bg-white px-6 py-3 text-navy shadow-md">
        <PriceBlock data={data} />
      </div>
      <div className="mt-5 space-y-1">
        {data.address && (
          <p className="flex items-center justify-center gap-1.5 text-xs font-medium text-primary-foreground/90">
            <MapPin className="h-3 w-3 shrink-0" /> {data.address}
          </p>
        )}
        {data.phone && (
          <p className="flex items-center justify-center gap-1.5 text-xs font-medium text-primary-foreground/90">
            <Phone className="h-3 w-3 shrink-0" /> {data.phone}
          </p>
        )}
      </div>
    </div>
  );
}

function Classic({ data }: { data: PosterData }) {
  return (
    <div className="overflow-hidden rounded-3xl border border-border bg-card shadow-sm">
      <div className="flex items-center gap-4 p-5">
        <img src={data.photo} alt="" className="h-20 w-20 shrink-0 rounded-2xl object-cover" />
        <div className="min-w-0">
          <p className="truncate text-[11px] font-bold tracking-wide text-primary uppercase">
            {data.shopName}
          </p>
          <h3 className="font-display truncate text-xl text-foreground">{data.itemName}</h3>
        </div>
      </div>
      <div className="border-t border-border px-5 py-4">
        <PriceBlock data={data} />
      </div>
      <div className="space-y-1 bg-muted px-5 py-3 text-left">
        {data.address && (
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <MapPin className="h-3 w-3 shrink-0" /> {data.address}
          </p>
        )}
        {data.phone && (
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Phone className="h-3 w-3 shrink-0" /> {data.phone}
          </p>
        )}
      </div>
    </div>
  );
}

export function TuitionPoster({
  template,
  data,
}: {
  template: PosterTemplateId;
  data: PosterData;
}) {
  if (template === "gradient") return <GradientHero data={data} />;
  if (template === "classic") return <Classic data={data} />;
  return <BoldBanner data={data} />;
}
