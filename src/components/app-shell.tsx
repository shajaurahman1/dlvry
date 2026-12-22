import { Link, useNavigate } from "@tanstack/react-router";
import { DlvryLogo } from "@/components/brand/logo";
import { BackButton } from "@/components/back-button";
import { NotificationBell } from "@/components/notification-bell";
import { useAuth } from "@/lib/auth";
import { LogOut } from "lucide-react";
import { type ReactNode } from "react";

export function AppShell({
  children,
  title,
  subtitle,
  actions,
}: {
  children: ReactNode;
  title?: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  const { signOut } = useAuth();
  const navigate = useNavigate();
  return (
    <div className="min-h-screen overflow-x-hidden bg-background">
      <header className="sticky top-0 z-40 bg-navy">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 px-5 py-4">
          <div className="flex items-center gap-2">
            <BackButton />
            <Link to="/">
              <DlvryLogo className="text-xl" tone="light" />
            </Link>
          </div>
          <div className="flex items-center gap-2">
            <NotificationBell />
            <button
              onClick={async () => {
                await signOut();
                navigate({ to: "/" });
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-navy-light px-3 py-1.5 text-xs font-medium text-white/80 transition hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign out
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-5 pb-shell pt-8">
        {(title || actions) && (
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              {subtitle && (
                <p className="font-serif-italic text-sm text-muted-foreground">{subtitle}</p>
              )}
              {title && (
                <h1 className="mt-1 text-3xl font-black tracking-tight md:text-4xl">{title}</h1>
              )}
            </div>
            {actions}
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
