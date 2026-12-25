import { pageHead } from "@/lib/metadata";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/auth";
import {
  startPhoneVerification,
  checkPhoneVerificationStatus,
} from "@/lib/contact-verification.functions";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/lib/utils";
import { toast } from "sonner";
import { MessageCircle, ShieldCheck } from "lucide-react";

type SearchParams = { redirect?: string };

export const Route = createFileRoute("/verify-contact")({
  validateSearch: (s: Record<string, unknown>): SearchParams => ({
    redirect: typeof s.redirect === "string" ? s.redirect : undefined,
  }),
  head: () =>
    pageHead(
      "Verify your number",
      "Confirm your WhatsApp number so it's really you behind your MOVEBY listings.",
      "/verify-contact",
      { noindex: true },
    ),
  component: VerifyContactPage,
});

function VerifyContactPage() {
  const { user, profile, loading, refresh } = useAuth();
  const navigate = useNavigate();
  const { redirect } = Route.useSearch();
  const [step, setStep] = useState<"start" | "waiting" | "done">("start");
  const [code, setCode] = useState("");
  const [waNumber, setWaNumber] = useState("");
  const [busy, setBusy] = useState(false);
  const [verifiedPhone, setVerifiedPhone] = useState("");
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (loading) return;
    if (!user) navigate({ to: "/auth" });
    else if (profile?.phone_verified_at) navigate({ to: (redirect as "/") || "/" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, user, profile?.phone_verified_at]);

  useEffect(() => {
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, []);

  const begin = async () => {
    setBusy(true);
    try {
      const res = await startPhoneVerification();
      setCode(res.code);
      setWaNumber(res.businessNumber);
      setStep("waiting");
      pollRef.current = setInterval(async () => {
        const status = await checkPhoneVerificationStatus();
        if (status.verified) {
          if (pollRef.current) clearInterval(pollRef.current);
          setVerifiedPhone(status.phone ?? "");
          setStep("done");
          await refresh();
        }
      }, 3000);
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't start verification"));
    } finally {
      setBusy(false);
    }
  };

  if (loading || !user || profile?.phone_verified_at) return null;

  const waLink = `https://wa.me/${waNumber}?text=${encodeURIComponent(code)}`;

  return (
    <AppShell title="Verify your number" subtitle="One quick step before you post or list anything">
      <div className="card-elevated space-y-5 p-8 text-center">
        {step === "start" && (
          <>
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-emerald-100">
              <ShieldCheck className="h-7 w-7 text-emerald-600" />
            </div>
            <p className="text-sm text-muted-foreground">
              To stop people from listing someone else's number as their own, every MOVEBY account
              confirms a real WhatsApp number once. You'll send a short code from your own WhatsApp
              — that number becomes your permanent contact number everywhere on MOVEBY.
            </p>
            <Button
              onClick={begin}
              disabled={busy}
              className="h-12 w-full rounded-full font-semibold"
            >
              {busy ? "Starting…" : "Verify my WhatsApp number"}
            </Button>
          </>
        )}

        {step === "waiting" && (
          <>
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-emerald-100">
              <MessageCircle className="h-7 w-7 text-emerald-600" />
            </div>
            <p className="text-sm text-muted-foreground">
              Tap below to open WhatsApp with your code already filled in, then just hit send. We'll
              pick it up automatically — no need to come back and check.
            </p>
            <a
              href={waLink}
              target="_blank"
              rel="noopener noreferrer"
              className="market-tap inline-flex h-12 w-full items-center justify-center rounded-full bg-emerald-600 font-semibold text-white"
            >
              Open WhatsApp &amp; send code {code}
            </a>
            <p className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
              Waiting for your message…
            </p>
          </>
        )}

        {step === "done" && (
          <>
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-emerald-100">
              <ShieldCheck className="h-7 w-7 text-emerald-600" />
            </div>
            <p className="text-sm font-medium text-foreground">Verified — {verifiedPhone}</p>
            <p className="text-sm text-muted-foreground">
              This is now your number everywhere on MOVEBY. You're all set.
            </p>
            <Button
              onClick={() => navigate({ to: (redirect as "/") || "/" })}
              className="h-12 w-full rounded-full font-semibold"
            >
              Continue
            </Button>
          </>
        )}
      </div>
    </AppShell>
  );
}
