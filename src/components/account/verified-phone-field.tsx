import { Label } from "@/components/ui/label";
import { Lock } from "lucide-react";

// Every place that used to let someone type in whatever phone number they
// wanted (blood/taxi/medical listings, onboarding, settings) shows this
// instead — the number was proven once via /verify-contact and can't be
// swapped out afterwards, which is the whole point.
export function VerifiedPhoneField({ phone, label = "Phone" }: { phone: string; label?: string }) {
  return (
    <div>
      <Label className="text-sm font-medium">{label}</Label>
      <div className="mt-1.5 flex items-center gap-2 rounded-md border border-border bg-muted/40 px-3 py-2.5 text-sm text-foreground">
        <Lock className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        <span className="truncate">{phone || "Not verified yet"}</span>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        Your verified number — shown everywhere on MOVEBY, can't be changed here.
      </p>
    </div>
  );
}
