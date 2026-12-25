import { CheckCircle2, AlertCircle } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isValidGstin } from "@/lib/gst";

/** A plain GST number input with a live "looks right" hint — the real
 *  verified/not-verified call is always made server-side on submit (see
 *  gst.ts + shop.functions.ts); this is just early feedback so a typo
 *  doesn't quietly go in unverified. */
export function GstField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const trimmed = value.trim();
  const ok = trimmed.length > 0 && isValidGstin(trimmed);
  const bad = trimmed.length >= 15 && !ok;
  return (
    <div>
      <Label>GST number (optional)</Label>
      <Input
        className="mt-1.5"
        value={value}
        onChange={(e) => onChange(e.target.value.toUpperCase())}
        placeholder="22AAAAA0000A1Z5"
        maxLength={15}
      />
      {ok && (
        <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-emerald-600">
          <CheckCircle2 className="h-3.5 w-3.5" /> Looks valid — you'll get a Verified badge
        </p>
      )}
      {bad && (
        <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-destructive">
          <AlertCircle className="h-3.5 w-3.5" /> That doesn't look like a valid GSTIN —
          double-check it
        </p>
      )}
    </div>
  );
}
