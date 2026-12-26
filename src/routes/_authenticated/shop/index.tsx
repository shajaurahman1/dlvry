import { pageHead } from "@/lib/metadata";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState, lazy, Suspense } from "react";
import { useAuth } from "@/lib/auth";
import { getMyShop, blockDriver } from "@/lib/shop.functions";
import { errorMessage } from "@/lib/utils";
import {
  listShopOrders,
  createOrder as createOrderFn,
  confirmPayment,
  cancelOrder,
  resendOrder,
  clearShopHistory,
  markOtpSent,
  expireStaleOrders,
  getNearbyOnlineDriverCount,
} from "@/lib/orders.functions";
import { AppShell } from "@/components/app-shell";
import { NotificationPromptCard } from "@/components/notification-prompt-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Plus,
  Clock,
  CheckCircle2,
  PackageCheck,
  Settings,
  XCircle,
  Truck,
  CalendarDays,
  RefreshCw,
  Trash2,
  MessageCircle,
  FileText,
  UserX,
  ShoppingBasket,
  Store,
} from "lucide-react";
import { OrderDetailsReport } from "@/components/order-details-report";
import {
  ORDER_STATUS_LABEL,
  ORDER_STATUS_TONE,
  fmtCurrency,
  CURRENCIES,
  timeAgo,
  minutesLeft,
  SEARCHING_STATUSES,
  TERMINAL_STATUSES,
} from "@/lib/orders";
import { toast } from "sonner";
import { SERVICE_SHOP_CATEGORY_SLUGS, getServiceCategoryBySlug } from "@/lib/market-categories";
import type { PickedLocation } from "@/components/location-picker";

const LocationPicker = lazy(() =>
  import("@/components/location-picker").then((m) => ({ default: m.LocationPicker })),
);

export const Route = createFileRoute("/_authenticated/shop/")({
  head: () =>
    pageHead("Shop dispatch", "Manage shop pickup requests and deliveries on MOVEBY.", "/shop", {
      noindex: true,
    }),
  component: ShopDashboard,
});

type Order = Awaited<ReturnType<typeof listShopOrders>>[number] & {
  id: string;
  status: string;
  created_at: string;
  expires_at: string | null;
  delivery_otp: string | null;
  otp_sent_at?: string | null;
  order_description: string;
  customer_name: string;
  customer_phone: string;
  customer_address: string;
  payment_method: string;
  total_amount: number;
  order_amount: number;
  delivery_charge: number;
  cancel_reason?: string | null;
  driver_id?: string | null;
  driver_name?: string | null;
  driver_phone?: string | null;
};
type Shop = NonNullable<Awaited<ReturnType<typeof getMyShop>>> & {
  id: string;
  shop_name: string;
  shop_category: string;
  shop_photo_url: string | null;
  approval_status: string;
  latitude: number;
  longitude: number;
  all_time_order_count?: number;
  currency?: string | null;
  shop_phone?: string | null;
  address?: string | null;
};
type Filter = "all" | "today" | "week" | "month" | "pending" | "active" | "completed" | "cancelled";

function ShopDashboard() {
  const { user, roles, loading } = useAuth();
  const navigate = useNavigate();
  const [shop, setShop] = useState<Shop | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [open, setOpen] = useState(false);
  const [dataLoading, setDataLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>("all");
  const [nearbyDrivers, setNearbyDrivers] = useState<number | null>(null);

  useEffect(() => {
    if (loading) return;
    if (!roles.includes("shopkeeper") && !roles.includes("admin")) {
      navigate({ to: "/onboarding" });
    }
  }, [roles, loading, navigate]);

  const load = async () => {
    if (!user) return;
    const s = await getMyShop();
    setShop(s as Shop | null);
    // Service businesses (tuition, plumbing, ...) don't dispatch deliveries,
    // so skip the order-dispatch data entirely — nothing below reads it.
    const category = (s as Shop | null)?.shop_category;
    if (!category || !SERVICE_SHOP_CATEGORY_SLUGS.includes(category)) {
      // Expiring stale "searching" orders used to only happen as a side
      // effect of a driver's dashboard polling — if no driver happened to
      // be online at the time, a shop's own expired order just sat there
      // forever with no driver ever coming. The shop polls too, so it can
      // do this itself.
      void expireStaleOrders().catch(() => {});
      const o = await listShopOrders();
      setOrders((o ?? []) as unknown as Order[]);
      void getNearbyOnlineDriverCount()
        .then((r) => setNearbyDrivers(r.count))
        .catch(() => {});
    }
    setDataLoading(false);
  };

  useEffect(() => {
    if (!user) return;
    void load();
    // Turso has no realtime push; poll for new/updated orders instead.
    const interval = setInterval(() => void load(), 15_000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const stats = useMemo(() => {
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const today = orders.filter((o) => new Date(o.created_at) >= startOfDay);
    const month = orders.filter((o) => new Date(o.created_at) >= startOfMonth);
    const active = orders.filter((o) => !TERMINAL_STATUSES.includes(o.status));
    const delivered = orders.filter((o) => o.status === "delivered");
    const cancelled = orders.filter((o) => o.status === "cancelled");
    return {
      today: today.length,
      month: month.length,
      total: orders.length,
      active: active.length,
      delivered: delivered.length,
      cancelled: cancelled.length,
    };
  }, [orders]);

  const filtered = useMemo(() => {
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const weekAgo = now.getTime() - 7 * 86400_000;
    const monthAgo = now.getTime() - 30 * 86400_000;
    return orders.filter((o) => {
      const t = new Date(o.created_at).getTime();
      switch (filter) {
        case "today":
          return t >= startOfDay;
        case "week":
          return t >= weekAgo;
        case "month":
          return t >= monthAgo;
        case "pending":
          return SEARCHING_STATUSES.includes(o.status);
        case "active":
          return !TERMINAL_STATUSES.includes(o.status) && !SEARCHING_STATUSES.includes(o.status);
        case "cancelled":
          return ["cancelled", "expired", "no_driver_found"].includes(o.status);
        case "completed":
          return o.status === "delivered";
        default:
          return true;
      }
    });
  }, [orders, filter]);

  if (dataLoading)
    return (
      <AppShell>
        <Skeleton />
      </AppShell>
    );

  if (!shop) {
    return (
      <AppShell title="Complete your profile" subtitle="A moment more">
        <div className="card-soft p-8 text-center">
          <p className="text-sm text-muted-foreground">
            Finish setting up your shop to start dispatching orders.
          </p>
          <Button className="mt-4 rounded-full" onClick={() => navigate({ to: "/onboarding" })}>
            Set up shop
          </Button>
        </div>
      </AppShell>
    );
  }

  // A service business (tuition, plumbing, electrician, salon, blood
  // donation) doesn't take delivery calls or dispatch drivers — its whole
  // reason to be here is posting offers, so it gets a different dashboard
  // entirely instead of a "Dispatch" screen with nothing to dispatch.
  const isServiceShop = SERVICE_SHOP_CATEGORY_SLUGS.includes(shop.shop_category);
  const serviceCategory = isServiceShop ? getServiceCategoryBySlug(shop.shop_category) : undefined;

  if (isServiceShop) {
    return (
      <AppShell subtitle={shop.shop_name} title="My offers">
        <NotificationPromptCard />
        <div className="mb-6 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => navigate({ to: "/market" })}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <Store className="h-3.5 w-3.5" /> Browse Moveby Market
          </button>
          <Button
            variant="outline"
            size="icon"
            className="h-11 w-11 shrink-0 rounded-full"
            onClick={() => navigate({ to: "/shop/settings" })}
            aria-label="Edit shop"
          >
            <Settings className="h-4 w-4" />
          </Button>
        </div>

        <div className="card-elevated mb-6 flex items-center gap-4 p-5">
          {shop.shop_photo_url ? (
            <img
              src={shop.shop_photo_url}
              alt={shop.shop_name}
              className="h-14 w-14 rounded-2xl object-cover"
            />
          ) : (
            <div className="grid h-14 w-14 place-items-center rounded-2xl bg-primary/10 text-lg font-black text-primary">
              {shop.shop_name.charAt(0)}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-bold">{shop.shop_name}</p>
            <p className="text-xs capitalize text-muted-foreground">
              {serviceCategory?.label ?? shop.shop_category}
            </p>
          </div>
          <span
            className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium ${
              shop.approval_status === "blocked"
                ? "bg-destructive/10 text-destructive"
                : "bg-primary/15 text-primary"
            }`}
          >
            {shop.approval_status === "blocked" ? "Blocked" : "Active"}
          </span>
        </div>

        {shop.approval_status === "blocked" && (
          <div className="mb-6 card-soft border-destructive/40 bg-destructive/10 p-4">
            <p className="text-sm font-medium">Your account has been blocked</p>
            <p className="mt-1 text-xs text-muted-foreground">Please contact support.</p>
          </div>
        )}

        <Button
          disabled={shop.approval_status === "blocked"}
          className={`mb-6 h-16 w-full rounded-2xl bg-gradient-to-br text-base font-bold text-white shadow-soft hover:opacity-90 ${
            serviceCategory?.gradient ?? "from-primary to-primary"
          }`}
          onClick={() => navigate({ to: "/shop/offers" })}
        >
          <ShoppingBasket className="mr-2 h-5 w-5" /> LIST A NEW OFFER
        </Button>

        <div className="card-soft p-5 text-sm text-muted-foreground">
          <p className="font-semibold text-foreground">
            This is where {serviceCategory?.label ?? "your service"} reaches the neighborhood.
          </p>
          <p className="mt-1.5">
            Post up to 3 offers at a time — each one shows up in the home page's service carousel
            and stays live for as long as you set, no stock photos or delivery dispatch needed.
          </p>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      subtitle={shop.shop_name}
      title="Dispatch"
      actions={
        nearbyDrivers !== null ? (
          <span
            title="Delivery partners online and free near your shop right now"
            className="flex shrink-0 items-center gap-1.5 rounded-full bg-success/15 px-3 py-1.5 text-xs font-semibold text-success"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-success" />
            {nearbyDrivers} drivers active now
          </span>
        ) : undefined
      }
    >
      <NotificationPromptCard />
      {/* Kept out of AppShell's title row (which doesn't wrap) so this
          doesn't get squeezed next to "Dispatch" and force the page to
          scroll sideways on narrow screens. */}
      <div className="mb-6 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => navigate({ to: "/market" })}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <Store className="h-3.5 w-3.5" /> Browse Moveby Market
        </button>
        <Button
          variant="outline"
          size="icon"
          className="h-11 w-11 shrink-0 rounded-full"
          onClick={() => navigate({ to: "/shop/settings" })}
          aria-label="Edit shop"
        >
          <Settings className="h-4 w-4" />
        </Button>
      </div>
      {/* Shop header card */}
      <div className="card-elevated mb-6 flex items-center gap-4 p-5">
        {shop.shop_photo_url ? (
          <img
            src={shop.shop_photo_url}
            alt={shop.shop_name}
            className="h-14 w-14 rounded-2xl object-cover"
          />
        ) : (
          <div className="grid h-14 w-14 place-items-center rounded-2xl bg-primary/10 text-lg font-black text-primary">
            {shop.shop_name.charAt(0)}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-bold">{shop.shop_name}</p>
          <p className="text-xs capitalize text-muted-foreground">{shop.shop_category}</p>
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium ${
            shop.approval_status === "blocked"
              ? "bg-destructive/10 text-destructive"
              : "bg-primary/15 text-primary"
          }`}
        >
          {shop.approval_status === "blocked" ? "Blocked" : "Active"}
        </span>
      </div>

      {shop.approval_status === "blocked" && (
        <div className="mb-6 card-soft border-destructive/40 bg-destructive/10 p-4">
          <p className="text-sm font-medium">Your account has been blocked</p>
          <p className="mt-1 text-xs text-muted-foreground">Please contact support.</p>
        </div>
      )}

      {/* Big CTA */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button
            disabled={shop.approval_status === "blocked"}
            className="mb-8 h-16 w-full rounded-2xl text-base font-bold shadow-soft"
          >
            <Plus className="mr-2 h-5 w-5" /> NEW DELIVERY REQUEST
          </Button>
        </DialogTrigger>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>New delivery request</DialogTitle>
          </DialogHeader>
          <NewOrderForm
            shop={shop}
            onCreated={() => {
              setOpen(false);
              load();
            }}
          />
        </DialogContent>
      </Dialog>

      <button
        type="button"
        onClick={() => navigate({ to: "/shop/offers" })}
        className="mb-8 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        <ShoppingBasket className="h-3.5 w-3.5" /> Market offers
      </button>

      {/* Stats grid */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <Stat label="Today" value={stats.today} icon={<CalendarDays className="h-4 w-4" />} />
        <Stat label="This month" value={stats.month} icon={<CalendarDays className="h-4 w-4" />} />
        <Stat
          label="All-time"
          value={shop.all_time_order_count ?? stats.total}
          icon={<PackageCheck className="h-4 w-4" />}
        />
        <Stat label="Active" value={stats.active} icon={<Clock className="h-4 w-4" />} accent />
        <Stat label="Delivered" value={stats.delivered} icon={<Truck className="h-4 w-4" />} />
        <Stat label="Cancelled" value={stats.cancelled} icon={<XCircle className="h-4 w-4" />} />
      </div>

      <div className="mt-10 mb-3 flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Orders
        </h2>
        {orders.length > 0 && (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <button
                type="button"
                className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-destructive"
              >
                <Trash2 className="h-3.5 w-3.5" /> Clear history
              </button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Clear order history?</AlertDialogTitle>
                <AlertDialogDescription>
                  Only orders older than 7 days will be cleared from this list.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={async () => {
                    try {
                      await clearShopHistory();
                      toast.success("History cleared");
                      load();
                    } catch (err) {
                      toast.error(errorMessage(err, "Failed to clear history"));
                    }
                  }}
                >
                  Clear
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </div>
      <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)} className="mb-4">
        <TabsList className="flex w-full flex-wrap gap-1 rounded-full bg-muted p-1">
          {(
            [
              "all",
              "today",
              "week",
              "month",
              "pending",
              "active",
              "completed",
              "cancelled",
            ] as Filter[]
          ).map((f) => (
            <TabsTrigger key={f} value={f} className="flex-1 rounded-full text-xs capitalize">
              {f}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {filtered.length === 0 ? (
        <div className="card-soft p-10 text-center">
          <p className="font-serif-italic text-muted-foreground">No orders in this view.</p>
          <p className="mt-2 text-sm text-muted-foreground">
            When a customer calls, tap REQUEST PICKUP.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((o) => (
            <ShopOrderCard
              key={o.id}
              order={o}
              onChange={load}
              shopCurrency={shop.currency}
              shopName={shop.shop_name}
              shopPhone={shop.shop_phone ?? null}
              shopAddress={shop.address ?? null}
            />
          ))}
        </div>
      )}
    </AppShell>
  );
}

function Stat({
  label,
  value,
  icon,
  accent,
}: {
  label: string;
  value: React.ReactNode;
  icon: React.ReactNode;
  accent?: boolean;
}) {
  return (
    <div className={`card-soft p-4 ${accent ? "ring-1 ring-primary/25" : ""}`}>
      <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-muted-foreground">
        {icon}
        {label}
      </div>
      <p className="mt-2 text-2xl font-black">{value}</p>
    </div>
  );
}

function ShopOrderCard({
  order,
  onChange,
  shopCurrency,
  shopName,
  shopPhone,
  shopAddress,
}: {
  order: Order;
  onChange: () => void;
  shopCurrency?: string | null;
  shopName?: string | null;
  shopPhone?: string | null;
  shopAddress?: string | null;
}) {
  const [busy, setBusy] = useState(false);
  const [showReport, setShowReport] = useState(false);

  const confirm = async () => {
    setBusy(true);
    try {
      await confirmPayment({ data: { orderId: order.id } });
      toast.success("Updated");
      onChange();
    } catch (err) {
      toast.error(errorMessage(err, "Failed to update"));
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    setBusy(true);
    try {
      await cancelOrder({ data: { orderId: order.id, reason: "Cancelled by shop" } });
      toast.success("Request cancelled");
      onChange();
    } catch (err) {
      toast.error(errorMessage(err, "Failed to cancel"));
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    setBusy(true);
    try {
      await resendOrder({ data: { orderId: order.id } });
      toast.success("Request sent again to nearby partners");
      onChange();
    } catch (err) {
      toast.error(errorMessage(err, "Could not resend this request."));
    } finally {
      setBusy(false);
    }
  };

  const block = async () => {
    if (!order.driver_id) return;
    setBusy(true);
    try {
      await blockDriver({ data: { driverId: order.driver_id } });
      toast.success("Blocked — they won't see your orders anymore");
    } catch (err) {
      toast.error(errorMessage(err, "Failed to block"));
    } finally {
      setBusy(false);
    }
  };

  const searching = SEARCHING_STATUSES.includes(order.status);
  const mins = minutesLeft(order.expires_at);
  const showOtp = !TERMINAL_STATUSES.includes(order.status) && !searching && order.delivery_otp;

  const whatsAppOtp = () => {
    if (!order.customer_phone?.trim()) {
      toast.error("Customer number not given");
      return;
    }
    const msg = `Hi ${order.customer_name}, your MOVEBY delivery code is *${order.delivery_otp}*. Please share it with the delivery partner when your order arrives.`;
    const phone = order.customer_phone.replace(/[^\d]/g, "");
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, "_blank");
    // Fire-and-forget — never make the UI wait on this.
    markOtpSent({ data: { orderId: order.id } })
      .then(onChange)
      .catch(() => {});
  };

  const nextAction = (() => {
    if (["going_to_shop", "arrived_at_shop", "reached_shop"].includes(order.status))
      return { label: "Confirm payment received", action: confirm };
    if (searching) return { label: "Cancel request", action: cancel, danger: true };
    return null;
  })();

  return (
    <div className="card-soft p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-semibold">{order.order_description}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {order.customer_name} ·{" "}
            <a href={`tel:${order.customer_phone}`} className="underline-offset-2 hover:underline">
              {order.customer_phone}
            </a>
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {timeAgo(order.created_at)}
            {searching && mins !== null && ` · expires in ${mins}m`}
            {` · ${order.payment_method.toUpperCase()}`}
          </p>
          {order.driver_id && !searching && (
            <p className="mt-1 text-xs text-muted-foreground">
              Delivery partner: {order.driver_name || "—"}
              {order.driver_phone && (
                <>
                  {" · "}
                  <a
                    href={`tel:${order.driver_phone}`}
                    className="underline-offset-2 hover:underline"
                  >
                    {order.driver_phone}
                  </a>
                </>
              )}
            </p>
          )}
          {order.driver_id && !searching && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <button
                  type="button"
                  disabled={busy}
                  className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-destructive hover:underline"
                >
                  <UserX className="h-3 w-3" /> Block this partner
                </button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Block {order.driver_name || "this partner"}?</AlertDialogTitle>
                  <AlertDialogDescription>
                    They'll stop seeing your orders, but can still accept orders from other shops —
                    this isn't a platform-wide ban. You can unblock them anytime from Settings.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={block}>Block</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>
        <div className="text-right">
          <span
            className={`inline-block rounded-full px-2.5 py-1 text-[11px] font-medium ${ORDER_STATUS_TONE[order.status]}`}
          >
            {ORDER_STATUS_LABEL[order.status]}
          </span>
          <p className="mt-2 text-lg font-black">{fmtCurrency(order.total_amount, shopCurrency)}</p>
          <p className="text-[11px] text-muted-foreground">
            Order {fmtCurrency(order.order_amount, shopCurrency)} + Delivery{" "}
            {fmtCurrency(order.delivery_charge, shopCurrency)}
          </p>
        </div>
      </div>

      {showOtp && (
        <div className="mt-4 rounded-xl bg-primary/5 px-4 py-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground">
              Delivery code — give this to the customer
            </span>
            <span className="text-lg font-black tracking-[0.3em] text-primary">
              {order.delivery_otp}
            </span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={whatsAppOtp}
              className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-card px-3 py-1.5 text-xs font-medium text-primary"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              {order.otp_sent_at ? "Resend code to customer" : "Send code to customer"}
            </button>
            {order.otp_sent_at && (
              <span className="text-[11px] text-muted-foreground">
                Sent {timeAgo(order.otp_sent_at)}
              </span>
            )}
          </div>
        </div>
      )}

      {(order.status === "no_driver_found" || order.status === "expired") && (
        <Button
          disabled={busy}
          variant="outline"
          onClick={resend}
          className="mt-4 h-10 w-full rounded-full text-sm font-semibold"
        >
          <RefreshCw className="mr-1.5 h-4 w-4" /> Send request again
        </Button>
      )}

      {nextAction && (
        <Button
          disabled={busy}
          variant={nextAction.danger ? "outline" : "default"}
          onClick={nextAction.action}
          className="mt-4 h-10 w-full rounded-full text-sm font-semibold"
        >
          {nextAction.label}
        </Button>
      )}

      <button
        type="button"
        onClick={() => setShowReport(true)}
        className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        <FileText className="h-3.5 w-3.5" /> View full details
      </button>
      {showReport && (
        <OrderDetailsReport
          order={{
            ...order,
            shop_name: (order.shop_name as string | null | undefined) ?? shopName,
            shop_phone: (order.shop_phone as string | null | undefined) ?? shopPhone,
            shop_address: (order.shop_address as string | null | undefined) ?? shopAddress,
          }}
          currency={shopCurrency}
          onClose={() => setShowReport(false)}
        />
      )}
    </div>
  );
}

function NewOrderForm({ shop, onCreated }: { shop: Shop; onCreated: () => void }) {
  const [f, setF] = useState({
    customer_name: "",
    customer_phone: "",
    customer_address: "",
    order_description: "",
    order_amount: "",
    delivery_charge: "",
    pickup_notes: "",
    delivery_mode: "vehicle",
  });
  const [customerLoc, setCustomerLoc] = useState<PickedLocation | null>(null);
  const [busy, setBusy] = useState(false);
  const total = (Number(f.order_amount) || 0) + (Number(f.delivery_charge) || 0);
  const symbol = CURRENCIES[shop.currency ?? "INR"]?.symbol ?? "₹";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.customer_name || !f.customer_phone || !f.customer_address || !f.order_description)
      return toast.error("Fill all required fields");
    if ((Number(f.delivery_charge) || 0) < 0)
      return toast.error(`Delivery charge can't be negative`);
    setBusy(true);
    try {
      await createOrderFn({
        data: {
          customer_name: f.customer_name,
          customer_phone: f.customer_phone,
          customer_address: f.customer_address,
          customer_lat: customerLoc?.lat ?? undefined,
          customer_lng: customerLoc?.lng ?? undefined,
          order_description: f.order_description,
          order_amount: Number(f.order_amount) || 0,
          delivery_charge: Number(f.delivery_charge) || 0,
          delivery_mode: f.delivery_mode as "walk" | "vehicle",
          payment_method: "cash",
          pickup_notes: f.pickup_notes,
          pickup_lat: shop.latitude,
          pickup_lng: shop.longitude,
        },
      });
      toast.success("Searching for a nearby delivery partner…");
      onCreated();
    } catch (err) {
      toast.error(errorMessage(err, "Failed to create order"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="max-h-[75vh] space-y-4 overflow-y-auto pr-1">
      <div className="grid gap-3 md:grid-cols-2">
        <FormField label="Customer name">
          <Input
            value={f.customer_name}
            onChange={(e) => setF({ ...f, customer_name: e.target.value })}
            required
          />
        </FormField>
        <FormField label="Customer phone">
          <Input
            value={f.customer_phone}
            onChange={(e) => setF({ ...f, customer_phone: e.target.value })}
            required
          />
        </FormField>
      </div>
      <FormField label="Delivery address">
        <Textarea
          rows={2}
          value={f.customer_address}
          onChange={(e) => setF({ ...f, customer_address: e.target.value })}
          required
        />
      </FormField>
      <FormField label="Delivery distance">
        <div className="flex gap-2">
          {(
            [
              { value: "walk", label: "Walkable distance" },
              { value: "vehicle", label: "Vehicle needed" },
            ] as const
          ).map((m) => (
            <button
              key={m.value}
              type="button"
              onClick={() => setF({ ...f, delivery_mode: m.value })}
              className={`flex-1 rounded-full border px-4 py-2 text-sm font-medium ${
                f.delivery_mode === m.value
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border bg-card text-muted-foreground"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </FormField>
      <Suspense
        fallback={
          <div className="rounded-xl border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
            Loading map…
          </div>
        }
      >
        <LocationPicker
          value={customerLoc}
          allowGps={false}
          title="Customer location (optional)"
          hint="Search the customer's address so the partner can navigate straight to them."
          onChange={(loc) => {
            setCustomerLoc(loc);
            if (loc.address && !f.customer_address)
              setF((prev) => ({ ...prev, customer_address: loc.address! }));
          }}
        />
      </Suspense>
      <FormField label="Order description">
        <Textarea
          rows={2}
          value={f.order_description}
          onChange={(e) => setF({ ...f, order_description: e.target.value })}
          required
        />
      </FormField>
      <div className="grid gap-3 md:grid-cols-2">
        <FormField label="Order amount (₹)">
          <Input
            type="number"
            min="0"
            value={f.order_amount}
            onChange={(e) => setF({ ...f, order_amount: e.target.value })}
            required
          />
        </FormField>
        <FormField label={`Delivery charge (${symbol})`}>
          <Input
            type="number"
            min="0"
            placeholder="e.g. 30"
            value={f.delivery_charge}
            onChange={(e) => setF({ ...f, delivery_charge: e.target.value })}
            required
          />
        </FormField>
      </div>
      <div className="rounded-2xl bg-primary/5 p-4">
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Total customer pays</span>
          <span className="text-xl font-black text-primary">
            {fmtCurrency(total, shop.currency)}
          </span>
        </div>
      </div>
      <FormField label="Notes (optional)">
        <Input
          value={f.pickup_notes}
          onChange={(e) => setF({ ...f, pickup_notes: e.target.value })}
          placeholder="e.g. Ready in 10 min"
        />
      </FormField>
      <Button type="submit" disabled={busy} className="h-11 w-full rounded-full font-semibold">
        {busy ? "Creating…" : "Create pickup request"}
      </Button>
    </form>
  );
}

function FormField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <Label className="text-sm font-medium">{label}</Label>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}

function Skeleton() {
  return (
    <div className="space-y-3">
      {[1, 2, 3].map((i) => (
        <div key={i} className="card-soft h-20 animate-pulse" />
      ))}
    </div>
  );
}
