// Rickshaw and taxi vehicle subtypes a driver can pick when listing
// themselves on /taxi. Images live in public/vehicles/*.webp (cropped and
// normalized to the same canvas size/scale so none look bigger or smaller
// than another when shown side by side).
export type VehicleType = "rickshaw" | "taxi";

export interface VehicleSubtype {
  slug: string;
  label: string;
  type: VehicleType;
  swatchFrom: string;
  swatchTo: string;
  image?: string;
}

export const VEHICLE_SUBTYPES: VehicleSubtype[] = [
  // Rickshaws
  {
    slug: "e-rickshaw",
    label: "E-rickshaw",
    type: "rickshaw",
    swatchFrom: "from-lime-400",
    swatchTo: "to-yellow-400",
    image: "/vehicles/e-rickshaw.webp",
  },
  {
    slug: "auto-big-black-yellow",
    label: "Big auto (black & yellow)",
    type: "rickshaw",
    swatchFrom: "from-neutral-700",
    swatchTo: "to-yellow-400",
    image: "/vehicles/auto-big-black-yellow.webp",
  },
  {
    slug: "auto-small-black-yellow",
    label: "Small auto (black & yellow)",
    type: "rickshaw",
    swatchFrom: "from-neutral-700",
    swatchTo: "to-yellow-300",
    image: "/vehicles/auto-small-black-yellow.webp",
  },
  {
    slug: "auto-big-green-yellow",
    label: "Big auto (green & yellow)",
    type: "rickshaw",
    swatchFrom: "from-emerald-600",
    swatchTo: "to-yellow-400",
    image: "/vehicles/auto-big-green-yellow.webp",
  },
  {
    slug: "auto-small-green-yellow",
    label: "Small auto (green & yellow)",
    type: "rickshaw",
    swatchFrom: "from-emerald-500",
    swatchTo: "to-yellow-300",
    image: "/vehicles/auto-small-green-yellow.webp",
  },
  {
    slug: "auto-blue",
    label: "Auto (blue)",
    type: "rickshaw",
    swatchFrom: "from-blue-600",
    swatchTo: "to-blue-400",
    image: "/vehicles/auto-blue.webp",
  },
  // Taxis
  {
    slug: "sedan",
    label: "Sedan",
    type: "taxi",
    swatchFrom: "from-slate-300",
    swatchTo: "to-slate-500",
    image: "/vehicles/sedan.webp",
  },
  {
    slug: "hatchback",
    label: "Hatchback",
    type: "taxi",
    swatchFrom: "from-sky-300",
    swatchTo: "to-sky-500",
    image: "/vehicles/hatchback.webp",
  },
  {
    slug: "suv",
    label: "SUV",
    type: "taxi",
    swatchFrom: "from-stone-500",
    swatchTo: "to-stone-700",
    image: "/vehicles/suv.webp",
  },
  {
    slug: "innova",
    label: "Innova-type",
    type: "taxi",
    swatchFrom: "from-zinc-400",
    swatchTo: "to-zinc-600",
    image: "/vehicles/innova.webp",
  },
  {
    slug: "ertiga",
    label: "Ertiga-type",
    type: "taxi",
    swatchFrom: "from-amber-500",
    swatchTo: "to-amber-700",
    image: "/vehicles/ertiga.webp",
  },
  {
    slug: "tempo-traveller",
    label: "Tempo traveller",
    type: "taxi",
    swatchFrom: "from-indigo-500",
    swatchTo: "to-indigo-700",
    image: "/vehicles/tempo-traveller.webp",
  },
];

export function subtypesFor(type: VehicleType): VehicleSubtype[] {
  return VEHICLE_SUBTYPES.filter((v) => v.type === type);
}

export function subtypeBySlug(slug: string): VehicleSubtype | undefined {
  return VEHICLE_SUBTYPES.find((v) => v.slug === slug);
}
