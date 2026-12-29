import { Phone } from "lucide-react";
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
}

export type PosterTemplateId = "after-school" | "private" | "exam-prep" | "need-help" | "bold";

export const POSTER_TEMPLATES: { id: PosterTemplateId; label: string }[] = [
  { id: "after-school", label: "After School" },
  { id: "private", label: "Private Tuition" },
  { id: "exam-prep", label: "Exam Prep" },
  { id: "need-help", label: "Need Help" },
  { id: "bold", label: "Bold" },
];

function hasDiscount(data: PosterData) {
  return Boolean(data.originalPrice.trim()) && Number(data.originalPrice) > Number(data.price);
}

function priceText(data: PosterData) {
  return `${fmtCurrency(data.price, data.currency)}${data.unit ? ` / ${data.unit}` : ""}`;
}

function AfterSchool({ data }: { data: PosterData }) {
  return (
    <div className="overflow-hidden rounded-3xl bg-[#2A22E0] shadow-sm">
      <div className="px-6 pt-5">
        <div className="flex items-center justify-between">
          <p className="truncate text-sm font-bold text-white">{data.shopName}</p>
          <span className="shrink-0 rounded-full bg-[#D7FF4A] px-2.5 py-1 text-[10px] font-black tracking-wide text-[#2A22E0] uppercase">
            Admissions open
          </span>
        </div>
        <div className="mt-2 border-t border-white/25" />
        <h3 className="font-condensed mt-4 text-4xl leading-[0.95] text-white uppercase">
          {data.itemName}
        </h3>
        <div className="mt-4">
          {hasDiscount(data) && (
            <p className="text-sm font-bold text-white/60 line-through">
              {fmtCurrency(data.originalPrice, data.currency)}
            </p>
          )}
          <p className="font-condensed text-3xl text-[#D7FF4A]">{priceText(data)}</p>
        </div>
      </div>
      <div className="mt-5 flex items-center justify-between gap-3 bg-[#D7FF4A] px-6 py-3.5">
        <div>
          <p className="text-[10px] font-black tracking-wide text-[#2A22E0] uppercase">
            Call or WhatsApp
          </p>
          <p className="text-sm font-black text-[#2A22E0]">{data.phone}</p>
        </div>
        {data.address && (
          <p className="max-w-[45%] text-right text-[11px] font-semibold text-[#2A22E0]">
            {data.address}
          </p>
        )}
      </div>
    </div>
  );
}

function Private({ data }: { data: PosterData }) {
  return (
    <div className="overflow-hidden rounded-3xl bg-[#F8ECD4] text-center shadow-sm">
      <div className="px-6 pt-6">
        <p className="text-xs font-bold tracking-[0.25em] text-[#6B1530] uppercase">
          {data.shopName}
        </p>
        <p className="font-serif-italic mt-2 text-sm text-[#6B1530]">Admissions open</p>
        <h3 className="font-serif-italic mt-2 text-4xl leading-[1.05] text-[#6B1530]">
          {data.itemName}
        </h3>
        <div className="mt-4 border-t border-[#6B1530]/30" />
        <div className="mt-4 flex items-center justify-center gap-6 pb-5">
          <div>
            {hasDiscount(data) && (
              <p className="text-xs font-semibold text-[#6B1530]/60 line-through">
                {fmtCurrency(data.originalPrice, data.currency)}
              </p>
            )}
            <p className="text-lg font-black text-[#6B1530]">{priceText(data)}</p>
          </div>
          {data.phone && <p className="text-sm font-bold text-[#6B1530]">Call {data.phone}</p>}
        </div>
      </div>
      {data.address && (
        <div className="bg-[#6B1530] px-6 py-3">
          <p className="text-xs font-semibold text-[#F8ECD4]">{data.address}</p>
        </div>
      )}
    </div>
  );
}

function ExamPrep({ data }: { data: PosterData }) {
  return (
    <div className="grid grid-cols-5 overflow-hidden rounded-3xl shadow-sm">
      <div className="col-span-3 bg-[#F5F1E6] p-5">
        <p className="truncate text-xs font-bold text-[#121212]">{data.shopName}</p>
        <h3 className="font-condensed mt-3 text-4xl leading-[0.9] break-words text-[#121212] uppercase">
          {data.itemName}
        </h3>
      </div>
      <div className="col-span-2 flex flex-col justify-between bg-[#121212] p-4">
        <div>
          <p className="text-[10px] font-black tracking-wide text-[#FF5A2B] uppercase">
            Admissions open
          </p>
        </div>
        <div className="border-t border-[#FF5A2B]/40 pt-2">
          {hasDiscount(data) && (
            <p className="text-[10px] font-semibold text-white/50 line-through">
              {fmtCurrency(data.originalPrice, data.currency)}
            </p>
          )}
          <p className="text-[10px] font-black tracking-wide text-[#FF5A2B] uppercase">
            Monthly fee
          </p>
          <p className="text-xl font-black text-white">{priceText(data)}</p>
        </div>
        {data.address && (
          <div className="mt-2 border-t border-[#FF5A2B]/40 pt-2">
            <p className="text-[10px] font-black tracking-wide text-[#FF5A2B] uppercase">Address</p>
            <p className="text-[11px] font-semibold text-white">{data.address}</p>
          </div>
        )}
      </div>
      <div className="col-span-5 flex items-center justify-between gap-2 bg-[#FF5A2B] px-5 py-2.5">
        <p className="text-[10px] font-black tracking-wide text-[#121212] uppercase">
          Call or WhatsApp
        </p>
        <p className="text-sm font-black text-[#121212]">{data.phone}</p>
      </div>
    </div>
  );
}

function NeedHelp({ data }: { data: PosterData }) {
  return (
    <div className="overflow-hidden rounded-3xl shadow-sm">
      <div className="flex items-center justify-between bg-[#FADCE8] px-5 py-3">
        <p className="truncate text-sm font-bold text-[#0E3B2E]">{data.shopName}</p>
        <p className="font-serif-italic shrink-0 text-xs text-[#0E3B2E]">Admissions open</p>
      </div>
      <div className="bg-[#0E3B2E] px-5 py-6">
        <p className="font-serif-italic text-2xl text-[#FADCE8]">Need help with</p>
        <h3 className="font-display mt-0.5 text-4xl leading-[0.95] break-words text-white">
          {data.itemName}
        </h3>
        <div className="mt-4 border-t border-white/20" />
        <div className="mt-3 flex items-center justify-between gap-2">
          <div>
            {hasDiscount(data) && (
              <p className="text-xs font-semibold text-white/50 line-through">
                {fmtCurrency(data.originalPrice, data.currency)}
              </p>
            )}
            <p className="text-lg font-black text-[#FADCE8]">{priceText(data)}</p>
          </div>
          {data.phone && (
            <p className="flex items-center gap-1 text-sm font-bold text-white">
              <Phone className="h-3.5 w-3.5 shrink-0" /> {data.phone}
            </p>
          )}
        </div>
        {data.address && <p className="mt-2 text-[11px] text-white/70">{data.address}</p>}
      </div>
    </div>
  );
}

function Bold({ data }: { data: PosterData }) {
  return (
    <div className="overflow-hidden rounded-3xl bg-[#F5CB1E] shadow-sm">
      <div className="flex items-center justify-between px-5 pt-4">
        <span className="text-[10px] font-black tracking-wide text-[#121212] uppercase">
          Admissions open
        </span>
        <p className="truncate text-xs font-bold text-[#121212]">{data.shopName}</p>
      </div>
      <h3 className="font-condensed mt-2 px-5 text-5xl leading-[0.9] break-words text-[#121212] uppercase">
        {data.itemName}
      </h3>
      <div className="mt-4 bg-[#121212] px-5 py-3 text-center">
        {hasDiscount(data) && (
          <p className="text-xs font-semibold text-white/50 line-through">
            {fmtCurrency(data.originalPrice, data.currency)}
          </p>
        )}
        <p className="font-condensed text-3xl text-[#F5CB1E]">{priceText(data)}</p>
      </div>
      <div className="flex items-center justify-between gap-2 px-5 py-3.5">
        <div>
          <p className="text-[10px] font-black tracking-wide text-[#121212] uppercase">Call</p>
          <p className="text-sm font-black text-[#121212]">{data.phone}</p>
        </div>
        {data.address && (
          <p className="max-w-[50%] text-right text-[11px] font-semibold text-[#121212]">
            {data.address}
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
  if (template === "private") return <Private data={data} />;
  if (template === "exam-prep") return <ExamPrep data={data} />;
  if (template === "need-help") return <NeedHelp data={data} />;
  if (template === "bold") return <Bold data={data} />;
  return <AfterSchool data={data} />;
}
