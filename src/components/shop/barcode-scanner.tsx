import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { uploadOfferPhoto } from "@/lib/offers.functions";

const PHOTO_FRAME_SIZE = 480;

/** Open Food Facts is a free, open grocery/FMCG database — no key needed —
 *  and the one place a barcode can plausibly resolve to a product name and
 *  photo for this app. We only read it client-side; nothing server-side
 *  depends on it, so there's no new host to allow in any server network
 *  policy. */
async function lookupBarcode(code: string): Promise<{ name: string; photo: string | null } | null> {
  const res = await fetch(
    `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=product_name,brands,image_front_url,image_url,image_front_small_url`,
  );
  if (!res.ok) return null;
  const json = await res.json();
  if (json.status !== 1 || !json.product) return null;
  const name = [json.product.brands, json.product.product_name].filter(Boolean).join(" ").trim();
  if (!name) return null;
  // Prefer the larger "display" photo over the small thumbnail — the thumb
  // is the one that was reading blurry once shown at full offer-photo size.
  const rawPhoto =
    json.product.image_front_url ??
    json.product.image_url ??
    json.product.image_front_small_url ??
    null;
  const photo = rawPhoto ? await centerCropToSquare(rawPhoto) : null;
  return { name: name.slice(0, 80), photo };
}

/** OFF photos come in whatever aspect ratio the product packaging has —
 *  cropping to a centered square client-side, then re-hosting it ourselves,
 *  makes it fit the same frame every other offer photo does instead of
 *  whatever object-cover happens to do with an odd-shaped source. Falls back
 *  to the original URL untouched if the photo can't be read (e.g. no CORS
 *  headers from the source) or the re-upload fails — a slightly-off crop
 *  beats no photo at all. */
async function centerCropToSquare(url: string): Promise<string> {
  const dataUrl = await new Promise<string | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = PHOTO_FRAME_SIZE;
        canvas.height = PHOTO_FRAME_SIZE;
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(null);
        const scale = PHOTO_FRAME_SIZE / Math.min(img.width, img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, PHOTO_FRAME_SIZE, PHOTO_FRAME_SIZE);
        ctx.drawImage(img, (PHOTO_FRAME_SIZE - w) / 2, (PHOTO_FRAME_SIZE - h) / 2, w, h);
        resolve(canvas.toDataURL("image/webp", 0.85));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
  if (!dataUrl) return url;
  try {
    const { url: hostedUrl } = await uploadOfferPhoto({ data: { dataUrl } });
    return hostedUrl;
  } catch {
    return url;
  }
}

/** Live camera barcode scanner for branded/packaged items — scan instead of
 *  typing, and we try to pull the product's own name and photo from a free
 *  product database so the shopkeeper only has to set price and unit. */
export function BarcodeScanner({
  open,
  onOpenChange,
  onResolved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onResolved: (result: { name: string; photo: string | null; code: string }) => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [status, setStatus] = useState<
    "starting" | "scanning" | "looking-up" | "unsupported" | "error"
  >("starting");
  const [errorDetail, setErrorDetail] = useState("");
  const [manualCode, setManualCode] = useState("");

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    let rafId: number;

    const stop = () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      if (rafId) cancelAnimationFrame(rafId);
    };

    const start = async () => {
      if (!("BarcodeDetector" in window)) {
        setStatus("unsupported");
        return;
      }
      if (!window.isSecureContext) {
        setErrorDetail(
          "This page isn't loaded securely (https), so the browser won't allow camera access.",
        );
        setStatus("error");
        return;
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        setErrorDetail(
          "This browser tab doesn't allow camera access — if you opened this link from inside another app, try opening moveby.in directly in Chrome instead.",
        );
        setStatus("error");
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setStatus("scanning");
        // @ts-expect-error -- BarcodeDetector isn't in the TS lib yet on all targets
        const detector = new window.BarcodeDetector({
          formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128"],
        });
        const tick = async () => {
          if (cancelled || !videoRef.current) return;
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes.length > 0) {
              const code = codes[0].rawValue as string;
              stop();
              setStatus("looking-up");
              const result = await lookupBarcode(code);
              if (!cancelled) {
                onResolved({ name: result?.name ?? "", photo: result?.photo ?? null, code });
                onOpenChange(false);
              }
              return;
            }
          } catch {
            // keep trying on transient detector errors
          }
          rafId = requestAnimationFrame(tick);
        };
        rafId = requestAnimationFrame(tick);
      } catch (err) {
        const name = err instanceof DOMException ? err.name : "";
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          // "NotAllowedError" means two very different things depending on
          // whether Chrome itself has a stored per-site decision. If it does
          // (state "denied"), the fix is in Chrome's own site settings. If it
          // doesn't — Chrome never even got to ask — the camera is blocked
          // for the browser app itself at the OS level, and no amount of
          // digging through Chrome's site settings will show a fix for it.
          let siteLevelBlock = false;
          try {
            const perm = await navigator.permissions.query({
              name: "camera" as PermissionName,
            });
            siteLevelBlock = perm.state === "denied";
          } catch {
            // Permissions API doesn't support "camera" in this browser —
            // assume the more common case below.
          }
          setErrorDetail(
            siteLevelBlock
              ? "Camera access is blocked for this site. In Chrome: tap the icon just left of the address bar (lock or ⓘ), open Permissions, turn Camera on, then reload this page."
              : "Camera access is turned off for this browser app itself, not just this site. On Android: open Settings → Apps → Chrome (or whichever browser you're using) → Permissions → Camera → Allow, then come back and reload this page.",
          );
        } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
          setErrorDetail("No camera was found on this device.");
        } else if (name === "NotReadableError") {
          setErrorDetail("The camera is in use by another app right now.");
        } else {
          setErrorDetail(
            "Couldn't access the camera — if you opened this link from inside another app, try opening moveby.in directly in Chrome instead.",
          );
        }
        setStatus("error");
      }
    };

    void start();
    return () => {
      cancelled = true;
      stop();
    };
  }, [open, onResolved, onOpenChange]);

  const submitManual = async () => {
    const code = manualCode.trim();
    if (!code) return;
    setStatus("looking-up");
    const result = await lookupBarcode(code);
    onResolved({ name: result?.name ?? "", photo: result?.photo ?? null, code });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Scan barcode</DialogTitle>
        </DialogHeader>
        {status === "unsupported" || status === "error" ? (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              {status === "unsupported"
                ? "Camera barcode scanning isn't supported on this device/browser."
                : errorDetail}{" "}
              You can type the barcode number instead.
            </p>
            <input
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="e.g. 8901030826591"
              className="w-full rounded-lg border border-border px-3 py-2 text-sm"
            />
            <Button onClick={submitManual} className="w-full rounded-full">
              Look up
            </Button>
            {status === "error" && (
              <Button
                variant="outline"
                onClick={() => window.location.reload()}
                className="w-full rounded-full"
              >
                Reload page &amp; try camera again
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="relative aspect-square overflow-hidden rounded-xl bg-black">
              <video ref={videoRef} className="h-full w-full object-cover" muted playsInline />
              <div className="pointer-events-none absolute inset-8 rounded-lg border-2 border-white/70" />
            </div>
            <p className="text-center text-xs text-muted-foreground">
              {status === "looking-up" ? "Looking up product…" : "Point the camera at the barcode"}
            </p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
