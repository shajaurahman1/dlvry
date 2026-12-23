import { pageHead } from "@/lib/metadata";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { useAuth } from "@/lib/auth";
import { AppShell } from "@/components/app-shell";
import marketWordmark from "@/assets/moveby-market-wordmark.webp";
import { Printer } from "lucide-react";

export const Route = createFileRoute("/_authenticated/shop/qr-poster")({
  head: () =>
    pageHead(
      "QR poster",
      "Download a printable poster with your shop's QR codes for MOVEBY Market.",
      "/shop/qr-poster",
      { noindex: true },
    ),
  component: QrPoster,
});

const PUBLIC_WEB_ORIGIN =
  (import.meta.env.VITE_PUBLIC_WEB_ORIGIN as string | undefined) || "https://www.moveby.in";

function QrPoster() {
  const { user, shop } = useAuth();
  const shopName = (shop?.shop_name as string | undefined) ?? "Your shop";
  const shopId = user?.id ?? "";

  const webCanvasRef = useRef<HTMLCanvasElement>(null);
  const appCanvasRef = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!shopId) return;
    const webUrl = `${PUBLIC_WEB_ORIGIN}/market/shop/${shopId}`;
    const appUrl = `https://play.google.com/store/apps/details?id=com.movebyapp.android&referrer=${encodeURIComponent(
      `shop=${shopId}`,
    )}`;
    const opts = { width: 360, margin: 1, color: { dark: "#0f3d2e", light: "#ffffff" } };
    Promise.all([
      webCanvasRef.current && QRCode.toCanvas(webCanvasRef.current, webUrl, opts),
      appCanvasRef.current && QRCode.toCanvas(appCanvasRef.current, appUrl, opts),
    ])
      .then(() => setReady(true))
      .catch(() => setReady(false));
  }, [shopId]);

  return (
    <AppShell title="QR poster" subtitle={shopName}>
      <div className="print:hidden">
        <p className="mb-4 text-sm text-muted-foreground">
          Print this and put it up at your counter. The <strong>app QR</strong> sends new customers
          to install MOVEBY and land straight on your shop's page; the <strong>browse QR</strong>{" "}
          opens your shop's offers in any browser, no app needed.
        </p>
        <button
          type="button"
          onClick={() => window.print()}
          disabled={!ready}
          className="market-tap mb-6 inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
        >
          <Printer className="h-4 w-4" /> Print / Save as PDF
        </button>
      </div>

      <div id="qr-poster-sheet" className="mx-auto max-w-xl overflow-hidden rounded-3xl bg-navy p-8 text-center shadow-sm print:rounded-none print:shadow-none">
        <img src={marketWordmark} alt="Moveby Market" className="mx-auto h-10 w-auto brightness-0 invert" />
        <h1 className="font-display mt-4 text-2xl text-white">{shopName}</h1>
        <p className="mt-1 text-sm text-white/70">on MOVEBY Market</p>

        <div className="mt-6 grid grid-cols-2 gap-4">
          <div className="rounded-2xl bg-white p-4">
            <canvas ref={appCanvasRef} className="mx-auto h-auto w-full" />
            <p className="mt-2 text-xs font-bold text-navy">Get the app</p>
            <p className="text-[10px] text-muted-foreground">First time? Installs MOVEBY</p>
          </div>
          <div className="rounded-2xl bg-white p-4">
            <canvas ref={webCanvasRef} className="mx-auto h-auto w-full" />
            <p className="mt-2 text-xs font-bold text-navy">Just browse</p>
            <p className="text-[10px] text-muted-foreground">Opens in your browser</p>
          </div>
        </div>

        <p className="mt-6 text-xs text-white/60">Scan to see today's offers</p>
      </div>

      <style>{`
        @media print {
          body * { visibility: hidden; }
          #qr-poster-sheet, #qr-poster-sheet * { visibility: visible; }
          #qr-poster-sheet { position: fixed; inset: 0; margin: 0; max-width: none; width: 100%; height: 100%; }
        }
      `}</style>
    </AppShell>
  );
}
