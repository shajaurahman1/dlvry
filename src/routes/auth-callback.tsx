import { pageHead } from "@/lib/metadata";
import { useEffect, useRef, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DlvryLogo } from "@/components/brand/logo";
import { Link } from "@tanstack/react-router";
import { errorMessage } from "@/lib/utils";

export const Route = createFileRoute("/auth-callback")({
  head: () =>
    pageHead(
      "Account recovery",
      "Complete sign-in or reset your MOVEBY password and continue in the app.",
      "/auth-callback",
      { noindex: true },
    ),
  component: AuthCallbackPage,
});

function AuthCallbackPage() {
  const navigate = useNavigate();
  const { user, roles, activeRole, loading } = useAuth();
  const processed = useRef(false);
  const [isRecovery, setIsRecovery] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [recoverySuccess, setRecoverySuccess] = useState(false);
  const [showAppThanks, setShowAppThanks] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // Once the session is established, send the person straight to their
  // dashboard — or, for a brand-new account, straight into shop setup —
  // instead of bouncing through the Market homepage first.
  useEffect(() => {
    if (!signedIn || loading || !user) return;
    if (roles.includes("admin")) navigate({ to: "/admin", replace: true });
    else if (activeRole === "driver" && roles.includes("driver"))
      navigate({ to: "/driver", replace: true });
    else if (activeRole === "shopkeeper" && roles.includes("shopkeeper"))
      navigate({ to: "/shop/offers", replace: true });
    else if (roles.includes("shopkeeper")) navigate({ to: "/shop/offers", replace: true });
    else if (roles.includes("driver")) navigate({ to: "/driver", replace: true });
    else navigate({ to: "/onboarding", replace: true, search: { role: "shopkeeper" } });
  }, [signedIn, loading, user, roles, activeRole, navigate]);

  useEffect(() => {
    if (processed.current) return;
    processed.current = true;

    const processAuth = async () => {
      const url = new URL(window.location.href);
      const code = url.searchParams.get("code");
      const errorDesc =
        url.searchParams.get("error_description") ||
        url.hash.match(/error_description=([^&]+)/)?.[1];

      if (errorDesc) {
        if (url.searchParams.get("type") === "recovery" || url.hash.includes("type=recovery")) {
          setIsRecovery(true);
          setErrorMsg(decodeURIComponent(errorDesc));
        } else {
          toast.error(decodeURIComponent(errorDesc));
          navigate({ to: "/auth", replace: true });
        }
        return;
      }

      const type = url.searchParams.get("type");
      const hashParams = new URLSearchParams(url.hash.replace(/^#/, ""));
      const accessToken = hashParams.get("access_token");
      const refreshToken = hashParams.get("refresh_token");
      const isRecoveryFlow =
        type === "recovery" || url.hash.includes("type=recovery") || url.href.includes("recovery");

      if (code) {
        // Exchange the recovery/PKCE code on all platforms (web + native)
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (error) {
          if (isRecoveryFlow) {
            setIsRecovery(true);
            setErrorMsg(error.message);
          } else {
            toast.error(error.message);
            navigate({ to: "/auth", replace: true });
          }
        } else {
          if (isRecoveryFlow) {
            setIsRecovery(true);
          } else {
            setSignedIn(true);
          }
        }
      } else if (accessToken && refreshToken) {
        // Implicit flow: tokens arrive in the URL hash
        const { error } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });

        if (error) {
          if (isRecoveryFlow) {
            setIsRecovery(true);
            setErrorMsg(error.message);
          } else {
            toast.error(error.message);
            navigate({ to: "/auth", replace: true });
          }
        } else {
          if (isRecoveryFlow) {
            setIsRecovery(true);
          } else {
            setSignedIn(true);
          }
        }
      } else {
        // Fallback: poll briefly in case Supabase auto-exchanged the code
        let session = null;
        for (let i = 0; i < 20; i++) {
          const { data } = await supabase.auth.getSession();
          if (data.session) {
            session = data.session;
            break;
          }
          await new Promise((r) => setTimeout(r, 100));
        }

        if (session) {
          if (isRecoveryFlow) {
            setIsRecovery(true);
          } else {
            setSignedIn(true);
          }
        } else {
          if (isRecoveryFlow) {
            setIsRecovery(true);
            setErrorMsg("Recovery link is invalid or has expired.");
          } else {
            toast.error("Sign in failed. Please try again.");
            navigate({ to: "/auth", replace: true });
          }
        }
      }
    };

    processAuth();
  }, [navigate]);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      toast.error("Passwords do not match.");
      return;
    }
    if (password.length < 6) {
      toast.error("Password must be at least 6 characters.");
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setRecoverySuccess(true);
      toast.success("Your password has been updated.");
    } catch (err: unknown) {
      toast.error(errorMessage(err, "Couldn't update password."));
    } finally {
      setBusy(false);
    }
  };

  if (isRecovery) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
        <div className="w-full max-w-md">
          <Link to="/" className="mb-10 flex justify-center">
            <DlvryLogo className="text-3xl" />
          </Link>
          <div className="card-elevated p-8">
            {recoverySuccess ? (
              <div className="text-center">
                <h3 className="mb-2 text-xl font-semibold text-foreground">
                  Password changed successfully
                </h3>
                <p className="mb-6 text-sm text-muted-foreground">
                  {showAppThanks
                    ? "Open the MOVEBY app and sign in with your new password."
                    : "You can continue with the app now."}
                </p>
                <div className="space-y-3">
                  <Button
                    type="button"
                    onClick={() => {
                      setShowAppThanks(true);
                      window.location.href = "com.movebyapp.android://callback";
                    }}
                    className="h-11 w-full rounded-full text-sm font-semibold"
                  >
                    Continue with app
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => navigate({ to: "/", replace: true })}
                    className="h-11 w-full rounded-full text-sm font-semibold"
                  >
                    Go to site dashboard
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="mb-6 rounded-lg bg-accent px-3 py-4 text-center">
                  <h3 className="text-base font-semibold text-foreground">Create New Password</h3>
                </div>
                {errorMsg ? (
                  <div className="mb-4 rounded-lg bg-destructive/10 p-4 text-center text-sm text-destructive">
                    {errorMsg}
                  </div>
                ) : (
                  <form onSubmit={handlePasswordChange} className="space-y-4">
                    <div>
                      <Label htmlFor="pw">New Password</Label>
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
                    <div>
                      <Label htmlFor="confirmPw">Confirm Password</Label>
                      <Input
                        id="confirmPw"
                        type="password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="••••••••"
                        className="mt-1.5"
                        required
                      />
                    </div>
                    <Button
                      type="submit"
                      disabled={busy || !password || password !== confirmPassword}
                      className="h-11 w-full rounded-full text-sm font-semibold"
                    >
                      {busy ? "Please wait…" : "Change Password"}
                    </Button>
                  </form>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="text-center">
        <p className="text-sm text-muted-foreground">Completing sign in...</p>
      </div>
    </div>
  );
}
