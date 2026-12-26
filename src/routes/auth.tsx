import { pageHead } from "@/lib/metadata";
import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { DlvryLogo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth";
import { isNativeApp } from "@/lib/platform";
import { z } from "zod";
import { errorMessage } from "@/lib/utils";

type SearchParams = {
  role?: "shopkeeper" | "driver" | "admin";
  mode?: "signin" | "signup" | "forgot";
};

export const Route = createFileRoute("/auth")({
  head: () =>
    pageHead(
      "Sign in",
      "Sign in or create your MOVEBY account to connect with local shops and delivery partners.",
      "/auth",
    ),
  validateSearch: (s: Record<string, unknown>): SearchParams => ({
    role: s.role === "shopkeeper" || s.role === "driver" || s.role === "admin" ? s.role : undefined,
    mode: s.mode === "signup" ? "signup" : s.mode === "forgot" ? "forgot" : "signin",
  }),
  component: AuthPage,
});

const gmailRegex = /^[a-zA-Z0-9._%+-]+@gmail\.com$/;

const schema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .refine((v) => gmailRegex.test(v), "Please enter a valid Gmail address."),
  password: z.string().min(6, "At least 6 characters"),
  fullName: z.string().trim().max(100).optional(),
});

function AuthPage() {
  const { role, mode } = Route.useSearch();
  const navigate = useNavigate();
  const { user, roles, activeRole, loading } = useAuth();
  const [tab, setTab] = useState<"signin" | "signup" | "forgot">(mode ?? "signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && user) {
      if (roles.includes("admin")) navigate({ to: "/admin" });
      else if (activeRole === "driver" && roles.includes("driver")) navigate({ to: "/driver" });
      else if (activeRole === "shopkeeper" && roles.includes("shopkeeper"))
        navigate({ to: "/shop/offers" });
      else if (roles.includes("shopkeeper")) navigate({ to: "/shop/offers" });
      else if (roles.includes("driver")) navigate({ to: "/driver" });
      else navigate({ to: "/onboarding" });
    }
  }, [loading, user, roles, activeRole, navigate]);

  const continueWithGoogle = async () => {
    setBusy(true);
    try {
      const native = isNativeApp();
      // Inside the native shell, window.location.origin is the bundled
      // WebView's own https://localhost — not a reachable address, so the
      // external browser's final redirect there would just fail (or get
      // silently swapped for Supabase's Site URL, landing the user "logged
      // in" in that browser tab while the app's own WebView never sees the
      // session). Send it to our custom scheme instead, the same one the
      // password-recovery flow already hands back to below and that
      // useNativeShell's appUrlOpen listener (src/lib/native.ts) is already
      // watching for — Android routes it straight back into the app.
      const redirectTo = native
        ? "com.movebyapp.android://callback"
        : `${window.location.origin}/auth-callback`;
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          // Inside the Android WebView, Google blocks sign-in with
          // "disallowed_useragent" — open the consent screen in the
          // system browser instead and let it deep-link back in.
          skipBrowserRedirect: native,
        },
      });
      if (error) throw error;
      if (native && data?.url) {
        const { Browser } = await import("@capacitor/browser");
        await Browser.open({ url: data.url });
      }
      // Otherwise the browser is already navigating to Google.
    } catch (err: unknown) {
      toast.error(errorMessage(err, "Couldn't start Google sign-in."));
      setBusy(false);
    }
  };

  const forgotPassword = async () => {
    const em = email.trim().toLowerCase();
    if (!em.endsWith("@gmail.com")) {
      toast.error("Enter your @gmail.com address first.");
      return;
    }
    setBusy(true);
    try {
      const webOrigin =
        (import.meta.env.VITE_PUBLIC_WEB_ORIGIN as string | undefined) || "https://moveby.in";
      const { error } = await supabase.auth.resetPasswordForEmail(em, {
        redirectTo: `${
          window.location.origin.startsWith("http") &&
          !window.location.hostname.includes("localhost")
            ? window.location.origin
            : webOrigin
        }/auth-callback?type=recovery`,
      });
      if (error) throw error;
      toast.success("Check your email for the password reset link.");
      setPassword("");
      setTab("signin");
    } catch (err: unknown) {
      toast.error(errorMessage(err, "Couldn't send the link."));
    } finally {
      setBusy(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (tab === "forgot") {
      await forgotPassword();
      return;
    }

    const parsed = schema.safeParse({ email, password, fullName });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }
    setBusy(true);
    try {
      if (tab === "signup") {
        if (!acceptTerms) {
          toast.error("Please accept the Terms & Conditions to continue.");
          setBusy(false);
          return;
        }
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/onboarding`,
            data: { full_name: fullName, intended_role: role ?? "shopkeeper" },
          },
        });
        if (error) throw error;
        toast.success("Account created. Let's set up your profile.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        toast.success("Welcome back.");
      }
    } catch (err: unknown) {
      const msg = errorMessage(err, "Something went wrong");
      const lower = msg.toLowerCase();
      if (lower.includes("invalid login") || lower.includes("invalid credentials")) {
        toast.error(tab === "signin" ? "Gmail account not found." : "Wrong email or password");
      } else if (lower.includes("user not found")) {
        toast.error("Gmail account not found.");
      } else {
        toast.error(msg);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md">
        <Link to="/" className="mb-10 flex justify-center">
          <DlvryLogo className="text-3xl" />
        </Link>
        <div className="card-elevated p-8">
          {tab !== "forgot" && (
            <div className="mb-6 flex gap-1 rounded-full bg-muted p-1">
              {(["signin", "signup"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={`flex-1 rounded-full px-4 py-2 text-sm font-medium transition ${
                    tab === t ? "bg-card text-foreground shadow-soft" : "text-muted-foreground"
                  }`}
                >
                  {t === "signin" ? "Sign in" : "Create account"}
                </button>
              ))}
            </div>
          )}

          {tab === "forgot" && (
            <div className="mb-6 rounded-lg bg-accent px-3 py-4 text-center">
              <h3 className="text-base font-semibold text-foreground">Reset Password</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Enter your email and we'll send you a link to create a new password.
              </p>
            </div>
          )}

          {role && tab === "signup" && (
            <p className="mb-4 rounded-lg bg-accent px-3 py-2 text-xs text-muted-foreground">
              Signing up as <span className="font-semibold capitalize text-foreground">{role}</span>
            </p>
          )}

          {tab !== "forgot" && (
            <>
              <button
                type="button"
                onClick={continueWithGoogle}
                disabled={busy}
                className="flex h-11 w-full items-center justify-center gap-3 rounded-full border border-border bg-card text-sm font-semibold text-foreground transition hover:bg-accent disabled:opacity-60"
              >
                <GoogleIcon className="h-5 w-5" />
                Continue with Google
              </button>
              <div className="my-5 flex items-center gap-3 text-xs font-medium text-muted-foreground">
                <span className="h-px flex-1 bg-border" />
                or continue with email
                <span className="h-px flex-1 bg-border" />
              </div>
            </>
          )}

          <form onSubmit={submit} className="space-y-4">
            {tab === "signup" && (
              <div>
                <Label htmlFor="name">Full name</Label>
                <Input
                  id="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your name"
                  className="mt-1.5"
                />
              </div>
            )}
            <div>
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@gmail.com"
                className="mt-1.5"
                required
              />
            </div>
            {tab !== "forgot" && (
              <div>
                <Label htmlFor="pw">Password</Label>
                <Input
                  id="pw"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="mt-1.5"
                  required
                />
              </div>
            )}
            {tab === "signup" && (
              <label className="flex items-start gap-2.5 rounded-xl border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  checked={acceptTerms}
                  onChange={(e) => setAcceptTerms(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-border accent-[color:oklch(0.55_0.13_155)]"
                />
                <span>
                  I have read and agree to the{" "}
                  <Link
                    to="/terms"
                    className="font-medium text-primary underline underline-offset-2"
                  >
                    Terms &amp; Conditions
                  </Link>{" "}
                  and{" "}
                  <Link
                    to="/privacy"
                    className="font-medium text-primary underline underline-offset-2"
                  >
                    Privacy Policy
                  </Link>
                  .
                </span>
              </label>
            )}
            <Button
              type="submit"
              disabled={busy || (tab === "signup" && !acceptTerms)}
              className="h-11 w-full rounded-full text-sm font-semibold"
            >
              {busy
                ? "Please wait…"
                : tab === "signin"
                  ? "Sign in"
                  : tab === "forgot"
                    ? "Send Recovery Link"
                    : "Create account"}
            </Button>
            {tab === "forgot" && (
              <button
                type="button"
                onClick={() => setTab("signin")}
                className="w-full text-center text-xs font-medium text-muted-foreground underline underline-offset-2 mt-4"
              >
                Back to sign in
              </button>
            )}
            {tab === "signin" && (
              <button
                type="button"
                onClick={() => setTab("forgot")}
                className="w-full text-center text-xs font-medium text-muted-foreground underline underline-offset-2"
              >
                Forgot password?
              </button>
            )}
          </form>
        </div>
        <p className="mt-6 text-center text-xs text-muted-foreground">
          <Link to="/terms" className="underline underline-offset-2">
            Terms &amp; Conditions
          </Link>{" "}
          ·{" "}
          <Link to="/privacy" className="underline underline-offset-2">
            Privacy Policy
          </Link>
        </p>
      </div>
    </div>
  );
}

function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.52 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.47c-.28 1.5-1.13 2.78-2.4 3.63v3.02h3.89c2.28-2.1 3.56-5.2 3.56-8.84Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.96-1.07 7.95-2.9l-3.89-3.02c-1.08.73-2.46 1.16-4.06 1.16-3.12 0-5.77-2.11-6.72-4.94H1.27v3.11C3.25 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.3a7.2 7.2 0 0 1 0-4.6V6.59H1.27a12 12 0 0 0 0 10.82l4.01-3.11Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.6 4.58 1.79l3.44-3.44C17.95 1.19 15.24 0 12 0 7.31 0 3.25 2.7 1.27 6.59l4.01 3.11C6.23 6.87 8.88 4.76 12 4.76Z"
      />
    </svg>
  );
}
