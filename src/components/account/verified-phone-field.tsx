import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Lock } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { setInitialPhone } from "@/lib/contact-verification.functions";
import { errorMessage } from "@/lib/utils";
import { toast } from "sonner";

// Every place that used to let someone type in whatever phone number they
// wanted (blood/taxi/medical listings, onboarding, settings) shows this
// instead — the number is locked in once set and can't be swapped out
// afterwards, which is the whole point. For a brand-new account with no
// phone yet, it instead lets them type one in directly, this one time:
// there's nowhere else in the app that ever gets them a number, so without
// this a first-time user would be stuck forever on a read-only "Not
// verified yet" box. Saving locks it immediately, same as a WhatsApp-
// verified number — it just skips that round trip for this first entry.
export function VerifiedPhoneField({ phone, label = "Phone" }: { phone: string; label?: string }) {
  const { refresh } = useAuth();
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  // Some callers build their own form state from profile.phone once on load
  // and don't re-sync it after refresh() updates the auth context — so this
  // also tracks its own last-saved value rather than trusting the parent to
  // notice in time.
  const [justSaved, setJustSaved] = useState("");

  const effectivePhone = phone || justSaved;

  if (effectivePhone) {
    return (
      <div>
        <Label className="text-sm font-medium">{label}</Label>
        <div className="mt-1.5 flex items-center gap-2 rounded-md border border-border bg-muted/40 px-3 py-2.5 text-sm text-foreground">
          <Lock className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          <span className="truncate">{effectivePhone}</span>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Your number — shown everywhere on MOVEBY, can't be changed here.
        </p>
      </div>
    );
  }

  const save = async () => {
    if (!value.trim()) return toast.error("Enter your phone number");
    setBusy(true);
    try {
      const res = await setInitialPhone({ data: { phone: value } });
      setJustSaved(res.phone);
      await refresh();
      toast.success("Number saved");
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't save that number"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <Label className="text-sm font-medium">{label}</Label>
      <div className="mt-1.5 flex gap-2">
        <Input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Your phone number"
          inputMode="tel"
          type="tel"
        />
        <Button type="button" onClick={save} disabled={busy} className="shrink-0">
          {busy ? "Saving…" : "Save"}
        </Button>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        Only add a number that's really yours — once saved it's locked in and shown everywhere on
        MOVEBY as your contact number.
      </p>
    </div>
  );
}
