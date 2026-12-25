import { createFileRoute, Outlet, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  component: Gate,
});

function Gate() {
  const { user, profile, phoneVerificationEnabled, loading } = useAuth();
  const navigate = useNavigate();
  const verified = !phoneVerificationEnabled || Boolean(profile?.phone_verified_at);
  useEffect(() => {
    if (loading) return;
    if (!user) navigate({ to: "/auth" });
    else if (!verified)
      navigate({ to: "/verify-contact", search: { redirect: window.location.pathname } });
  }, [loading, user, verified, navigate]);
  if (loading || !user || !verified) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
        Loading…
      </div>
    );
  }
  return <Outlet />;
}
