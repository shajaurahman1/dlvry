// Rickshaw and taxi vehicle subtypes a driver can pick when listing
// themselves on /taxi. `image` is filled in once real cropped photos exist
// (src/assets/vehicles/*.webp) — until then the UI falls back to a plain
// color swatch + label so the feature works end to end without them.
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
  },
  {
    slug: "auto-big-black-yellow",
    label: "Big auto (black & yellow)",
    type: "rickshaw",
    swatchFrom: "from-neutral-700",
    swatchTo: "to-yellow-400",
  },
  {
    slug: "auto-small-black-yellow",
    label: "Small auto (black & yellow)",
    type: "rickshaw",
    swatchFrom: "from-neutral-700",
    swatchTo: "to-yellow-300",
  },
  {
    slug: "auto-big-green-yellow",
    label: "Big auto (green & yellow)",
    type: "rickshaw",
    swatchFrom: "from-emerald-600",
    swatchTo: "to-yellow-400",
  },
  {
    slug: "auto-small-green-yellow",
    label: "Small auto (green & yellow)",
    type: "rickshaw",
    swatchFrom: "from-emerald-500",
    swatchTo: "to-yellow-300",
  },
  {
    slug: "auto-blue",
    label: "Auto (blue)",
    type: "rickshaw",
    swatchFrom: "from-blue-600",
    swatchTo: "to-blue-400",
  },
  // Taxis
  {
    slug: "sedan",
    label: "Sedan",
    type: "taxi",
    swatchFrom: "from-slate-300",
    swatchTo: "to-slate-500",
  },
  {
    slug: "hatchback",
    label: "Hatchback",
    type: "taxi",
    swatchFrom: "from-sky-300",
    swatchTo: "to-sky-500",
  },
  {
    slug: "suv",
    label: "SUV",
    type: "taxi",
    swatchFrom: "from-stone-500",
    swatchTo: "to-stone-700",
  },
  {
    slug: "innova",
    label: "Innova-type",
    type: "taxi",
    swatchFrom: "from-zinc-400",
    swatchTo: "to-zinc-600",
  },
  {
    slug: "ertiga",
    label: "Ertiga-type",
    type: "taxi",
    swatchFrom: "from-amber-500",
    swatchTo: "to-amber-700",
  },
  {
    slug: "tempo-traveller",
    label: "Tempo traveller",
    type: "taxi",
    swatchFrom: "from-indigo-500",
    swatchTo: "to-indigo-700",
  },
];

export function subtypesFor(type: VehicleType): VehicleSubtype[] {
  return VEHICLE_SUBTYPES.filter((v) => v.type === type);
}

export function subtypeBySlug(slug: string): VehicleSubtype | undefined {
  return VEHICLE_SUBTYPES.find((v) => v.slug === slug);
}
