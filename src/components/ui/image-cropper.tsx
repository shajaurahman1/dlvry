import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { ZoomIn } from "lucide-react";

const FRAME_SIZE = 280;
const OUTPUT_SIZE = 600;

/**
 * Generic crop/zoom/reposition tool for any image upload in the app — pick a
 * file, drag to reposition, use the slider to zoom, and only the square
 * frame gets kept. Not specific to any one upload surface; whoever owns the
 * upload button just needs a File and gets back a cropped webp data URL.
 */
export function ImageCropper({
  file,
  imageUrl,
  open,
  onOpenChange,
  onCropped,
}: {
  /** A freshly-picked file to crop. Mutually exclusive with imageUrl. */
  file?: File | null;
  /** An already-hosted photo to re-crop (e.g. resizing an offer's existing
   *  photo) instead of a fresh upload. Mutually exclusive with file. */
  imageUrl?: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCropped: (dataUrl: string) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [baseScale, setBaseScale] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [loadError, setLoadError] = useState(false);
  const dragRef = useRef<{ x: number; y: number; offset: { x: number; y: number } } | null>(null);

  useEffect(() => {
    if ((!file && !imageUrl) || !open) return;
    setLoadError(false);
    const objectUrl = file ? URL.createObjectURL(file) : null;
    const img = new Image();
    // Needed to read pixels back out via toDataURL for a cross-origin photo
    // (e.g. one already hosted on Vercel Blob or an external barcode lookup)
    // — harmless for same-origin/object URLs.
    img.crossOrigin = "anonymous";
    img.onload = () => {
      imgRef.current = img;
      // Cover the square frame regardless of the image's own aspect ratio.
      const scale = FRAME_SIZE / Math.min(img.width, img.height);
      setBaseScale(scale);
      setZoom(1);
      setOffset({ x: 0, y: 0 });
    };
    img.onerror = () => setLoadError(true);
    img.src = objectUrl ?? imageUrl ?? "";
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [file, imageUrl, open]);

  const draw = () => {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const scale = baseScale * zoom;
    const w = img.width * scale;
    const h = img.height * scale;
    ctx.clearRect(0, 0, FRAME_SIZE, FRAME_SIZE);
    ctx.drawImage(img, (FRAME_SIZE - w) / 2 + offset.x, (FRAME_SIZE - h) / 2 + offset.y, w, h);
  };

  useEffect(draw, [baseScale, zoom, offset]);

  const clampOffset = (next: { x: number; y: number }, scale: number) => {
    const img = imgRef.current;
    if (!img) return next;
    const w = img.width * scale;
    const h = img.height * scale;
    const maxX = Math.max(0, (w - FRAME_SIZE) / 2);
    const maxY = Math.max(0, (h - FRAME_SIZE) / 2);
    return {
      x: Math.min(maxX, Math.max(-maxX, next.x)),
      y: Math.min(maxY, Math.max(-maxY, next.y)),
    };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    (e.target as HTMLCanvasElement).setPointerCapture(e.pointerId);
    dragRef.current = { x: e.clientX, y: e.clientY, offset };
  };
  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.x;
    const dy = e.clientY - dragRef.current.y;
    setOffset(
      clampOffset(
        { x: dragRef.current.offset.x + dx, y: dragRef.current.offset.y + dy },
        baseScale * zoom,
      ),
    );
  };
  const onPointerUp = () => {
    dragRef.current = null;
  };

  const [saveError, setSaveError] = useState(false);

  const confirm = () => {
    const img = imgRef.current;
    if (!img) return;
    const out = document.createElement("canvas");
    out.width = OUTPUT_SIZE;
    out.height = OUTPUT_SIZE;
    const ctx = out.getContext("2d");
    if (!ctx) return;
    const ratio = OUTPUT_SIZE / FRAME_SIZE;
    const scale = baseScale * zoom * ratio;
    const w = img.width * scale;
    const h = img.height * scale;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
    ctx.drawImage(
      img,
      (OUTPUT_SIZE - w) / 2 + offset.x * ratio,
      (OUTPUT_SIZE - h) / 2 + offset.y * ratio,
      w,
      h,
    );
    try {
      onCropped(out.toDataURL("image/webp", 0.9));
      onOpenChange(false);
    } catch {
      // Cross-origin photo without permissive CORS headers taints the
      // canvas — toDataURL throws a SecurityError instead of returning data.
      setSaveError(true);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Adjust photo</DialogTitle>
        </DialogHeader>
        {loadError || saveError ? (
          <p className="text-sm text-muted-foreground">
            Couldn't adjust this photo — try picking a different one instead.
          </p>
        ) : (
          <div className="flex flex-col items-center gap-4">
            <canvas
              ref={canvasRef}
              width={FRAME_SIZE}
              height={FRAME_SIZE}
              className="touch-none rounded-xl border border-border bg-muted"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerLeave={onPointerUp}
            />
            <div className="flex w-full items-center gap-3">
              <ZoomIn className="h-4 w-4 shrink-0 text-muted-foreground" />
              <Slider
                value={[zoom]}
                min={1}
                max={3}
                step={0.01}
                onValueChange={([v]) => {
                  setZoom(v);
                  setOffset((o) => clampOffset(o, baseScale * v));
                }}
              />
            </div>
            <p className="text-xs text-muted-foreground">Drag to reposition, slide to zoom.</p>
            <Button onClick={confirm} className="w-full rounded-full font-semibold">
              Use this photo
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
