import { useEffect, useMemo, useState } from "react";
import useEmblaCarousel from "embla-carousel-react";
import AutoScroll from "embla-carousel-auto-scroll";
import { Link } from "@tanstack/react-router";
import { listServicePosters } from "@/lib/offers.functions";
import { getServiceCategoryBySlug } from "@/lib/market-categories";
import { fmtCurrency } from "@/lib/orders";
import { ArrowRight } from "lucide-react";

interface ServicePoster {
  id: string;
  shop_id: string;
  item_name: string;
  price: number;
  unit: string | null;
  shop_name: string;
  shop_category: string;
  currency: string | null;
}

export function ServicePosterCarousel() {
  const [posters, setPosters] = useState<ServicePoster[]>([]);
  const autoScroll = useMemo(
    () => AutoScroll({ speed: 0.6, startDelay: 1200, stopOnInteraction: false, stopOnMouseEnter: true }),
    [],
  );
  const [wheelRef] = useEmblaCarousel({ loop: true, dragFree: true, align: "start" }, [autoScroll]);

  useEffect(() => {
    void listServicePosters()
      .then((res) => setPosters(res as unknown as ServicePoster[]))
      .catch(() => {});
  }, []);

  if (posters.length === 0) return null;

  return (
    <section className="py-6">
      <h2 className="font-display mb-3 text-lg text-foreground">Services near you</h2>
      <div
        className="poster-wheel"
        ref={wheelRef}
        role="region"
        aria-label="Service offers"
        aria-roledescription="carousel"
      >
        <div className="poster-track">
          {posters.map((p) => {
            const category = getServiceCategoryBySlug(p.shop_category);
            return (
              <div key={p.id} className="poster-slide" role="group" aria-roledescription="slide">
                <div
                  className={`poster-card market-lift bg-gradient-to-br ${category?.gradient ?? "from-blue-600 to-indigo-800"}`}
                >
                  <p className="text-2xl font-black leading-tight">
                    {category?.headline ?? "Service available"}
                  </p>
                  <p className="mt-3 truncate text-sm font-semibold text-white/90">{p.shop_name}</p>
                  <p className="truncate text-sm text-white/80">{p.item_name}</p>
                  <p className="mt-3 text-xl font-black">
                    {fmtCurrency(p.price, p.currency)}
                    {p.unit ? `/${p.unit}` : ""}
                  </p>
                  <Link
                    to="/market/offer/$id"
                    params={{ id: p.id }}
                    className="market-tap mt-5 inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-bold text-navy"
                  >
                    View more details <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
