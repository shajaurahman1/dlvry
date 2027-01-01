import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { isNativeApp } from "@/lib/platform";
import { errorMessage } from "@/lib/utils";
import { toast } from "sonner";

export function GoogleSignInButton({ className }: { className?: string }) {
  const [busy, setBusy] = useState(false);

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
      // password-recovery flow already hands back to and that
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

  return (
    <button
      type="button"
      onClick={continueWithGoogle}
      disabled={busy}
      className={
        className ??
        "flex h-11 w-full items-center justify-center gap-3 rounded-full border border-border bg-card text-sm font-semibold text-foreground transition hover:bg-accent disabled:opacity-60"
      }
    >
      <GoogleIcon className="h-5 w-5" />
      {busy ? "Please wait…" : "Continue with Google"}
    </button>
  );
}

export function GoogleIcon({ className }: { className?: string }) {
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
