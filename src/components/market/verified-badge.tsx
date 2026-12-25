/** Shown only when a shop's GST number has passed the check-digit
 *  validation (see src/lib/gst.ts) — never shopkeeper- or admin-set. */
export function VerifiedBadge({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <img
      src="/badges/verified-shop.webp"
      alt="GST verified"
      title="GST verified"
      className={`inline-block shrink-0 ${className}`}
    />
  );
}
