import { Link } from "@tanstack/react-router";
import { SERVICE_CATEGORIES, type ServiceCategory } from "@/lib/market-categories";

// Replaces the old poster carousel: instead of only showing categories that
// happen to have a live offer right now, this is a fixed directory of every
// service type MOVEBY supports — tapping one goes straight to that
// category's nearby page (/services/$category), same idea as tapping a
// product category tile, so "no plumbers nearby yet" is a normal empty
// state there rather than the whole card just not existing here.
function ServiceCategoryCard({ category }: { category: ServiceCategory }) {
  // Tuition has its own dedicated page (/tuition — list yourself, one-tap
  // call, same as blood/taxi) instead of the generic shop/offer category
  // feed every other service type uses.
  const linkProps =
    category.slug === "tuition"
      ? { to: "/tuition" as const }
      : { to: "/services/$category" as const, params: { category: category.slug } };
  return (
    <Link
      {...linkProps}
      className={`market-tap market-lift relative flex h-24 items-center overflow-hidden rounded-2xl bg-gradient-to-br px-4 shadow-sm ${category.gradient}`}
    >
      {category.photo && (
        <img
          src={category.photo}
          alt=""
          className="pointer-events-none absolute -right-5 -top-3 h-28 w-28 rounded-2xl object-cover opacity-35 [-webkit-mask-image:linear-gradient(to_left,black,transparent)] [mask-image:linear-gradient(to_left,black,transparent)]"
        />
      )}
      <span className="relative z-10 max-w-[65%] text-sm font-bold leading-tight text-white drop-shadow-sm sm:text-base">
        {category.label}
      </span>
    </Link>
  );
}

// Blood donation already has its own dedicated tab and flow (/blood, donor
// vs request, no offer/price involved) — showing it again here as a plain
// "nearby offers" category card would be a confusing second, weaker entry
// point to the same thing.
const DIRECTORY_CATEGORIES = SERVICE_CATEGORIES.filter((c) => c.slug !== "blood-donation");

export function ServiceCategoryGrid() {
  return (
    <section className="py-6">
      <h2 className="font-display mb-3 text-lg text-foreground">Browse by service</h2>
      <div className="grid grid-cols-2 gap-3">
        {DIRECTORY_CATEGORIES.map((c) => (
          <ServiceCategoryCard key={c.slug} category={c} />
        ))}
      </div>
    </section>
  );
}
