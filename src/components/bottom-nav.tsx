import { Link, useRouterState } from "@tanstack/react-router";
import { Home, Truck, Droplet, Car, Hospital, User } from "lucide-react";
import { useAuth } from "@/lib/auth";

const HIDE_ON = ["/auth", "/auth-callback"];

export function BottomNav() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { user, roles, activeRole, loading } = useAuth();

  if (HIDE_ON.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return null;

  const accountTarget = (() => {
    if (loading) return { to: "/" as const, search: undefined };
    if (!user) return { to: "/auth" as const, search: undefined };
    if (roles.length === 0) return { to: "/onboarding" as const, search: { role: "shopkeeper" } };
    // An admin who is also a shopkeeper/driver still sees their own normal
    // account window here — the admin dashboard is reached from a button on
    // that page instead, not by hijacking the whole Account tab. Only an
    // admin-only account (no shop, no driver profile) goes straight to /admin.
    if (activeRole === "driver" && roles.includes("driver"))
      return { to: "/driver" as const, search: undefined };
    if (activeRole === "shopkeeper" && roles.includes("shopkeeper"))
      return { to: "/shop/offers" as const, search: undefined };
    if (roles.includes("shopkeeper")) return { to: "/shop/offers" as const, search: undefined };
    if (roles.includes("driver")) return { to: "/driver" as const, search: undefined };
    if (roles.includes("admin")) return { to: "/admin" as const, search: undefined };
    return { to: "/driver" as const, search: undefined };
  })();

  const isActive = (to: string) => (to === "/" ? pathname === "/" : pathname.startsWith(to));

  return (
    <nav className="bottom-nav" aria-label="Primary">
      <div className="mx-auto flex max-w-5xl">
        <Link to="/" className="bottom-nav-item market-tap" data-active={isActive("/")}>
          <Home className="h-6 w-6" />
          <span className="text-[10px] font-semibold">Home</span>
        </Link>
        <Link
          to="/delivery"
          className="bottom-nav-item market-tap"
          data-active={isActive("/delivery")}
        >
          <Truck className="h-6 w-6" />
          <span className="text-[10px] font-semibold">Delivery</span>
        </Link>
        <Link to="/blood" className="bottom-nav-item market-tap" data-active={isActive("/blood")}>
          <Droplet className="h-6 w-6" />
          <span className="text-[10px] font-semibold">Blood</span>
        </Link>
        <Link to="/taxi" className="bottom-nav-item market-tap" data-active={isActive("/taxi")}>
          <Car className="h-6 w-6" />
          <span className="text-[10px] font-semibold">Taxi</span>
        </Link>
        <Link
          to="/medical"
          className="bottom-nav-item market-tap"
          data-active={isActive("/medical")}
        >
          <Hospital className="h-6 w-6" />
          <span className="text-[10px] font-semibold">Medical</span>
        </Link>
        <Link
          to={accountTarget.to}
          search={accountTarget.search as never}
          className="bottom-nav-item market-tap"
          data-active={["/shop", "/driver", "/admin", "/onboarding", "/auth"].some((p) =>
            isActive(p),
          )}
        >
          <User className="h-6 w-6" />
          <span className="text-[10px] font-semibold">Account</span>
        </Link>
      </div>
    </nav>
  );
}
