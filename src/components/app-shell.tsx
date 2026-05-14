"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, LayoutGrid, ListTodo, Menu, Settings, UserRound, X } from "lucide-react";

import { InstallButton } from "@/components/install-button";
import { SyncStatus } from "@/components/sync-status";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api/client";
import { endBrowserSession } from "@/lib/auth/client-session";
import { cn } from "@/lib/utils";

const nav = [
  { href: "/calendar", label: "Agenda", icon: CalendarDays },
  { href: "/calendars", label: "Calendriers", icon: LayoutGrid },
  { href: "/tasks", label: "Tâches", icon: ListTodo },
  { href: "/settings", label: "Réglages", icon: Settings },
  { href: "/account", label: "Compte", icon: UserRound },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const minimal = pathname === "/login" || pathname === "/register" || pathname === "/";
  const isActive = (href: string) => pathname === href || (href === "/calendar" && pathname.startsWith("/calendar/"));

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (minimal) return;

    let cancelled = false;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;

    async function scheduleLogout() {
      try {
        const session = await apiFetch<{ user: unknown; expiresAt: string | null }>("/api/auth/me", {
          cache: "no-store",
        });

        if (cancelled) return;
        if (!session.user || !session.expiresAt) {
          await endBrowserSession();
          return;
        }

        const remainingMs = Math.max(0, new Date(session.expiresAt).getTime() - Date.now());
        timeoutId = setTimeout(() => {
          endBrowserSession();
        }, remainingMs);
      } catch {
        // A transient /api/auth/me failure should not kick the user out.
        // Server-rendered protected routes still redirect once the session is truly expired.
      }
    }

    scheduleLogout();

    return () => {
      cancelled = true;
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [minimal, pathname]);

  return (
    <div className="min-h-screen">
      <header className="line-sheen topbar-sheen sticky top-0 z-20 border-b border-border bg-background/92 backdrop-blur">
        <div
          className={cn(
            "relative w-full gap-3 px-4 lg:px-6",
            minimal
              ? "flex min-h-16 items-center justify-between py-3"
              : "grid h-16 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center"
          )}
        >
          {minimal && (
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="shrink-0 sm:hidden"
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? "Fermer le menu" : "Ouvrir le menu"}
              onClick={() => setMobileMenuOpen((open) => !open)}
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </Button>
          )}
          <Link
            href={minimal ? "/" : "/calendar"}
            className={cn(
              "flex min-w-0 items-center gap-3",
              minimal && "mx-auto text-center sm:mx-0 sm:text-left"
            )}
          >
            <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground", minimal && "hidden sm:flex")}>
              <CalendarDays className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-base font-semibold">SecureDuo</p>
              <p className="truncate text-xs text-muted-foreground">Agenda protégé</p>
            </div>
          </Link>
          {minimal && (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground sm:hidden">
              <CalendarDays className="h-5 w-5" />
            </div>
          )}
          {!minimal && (
            <div className="hidden justify-center gap-1 xl:flex">
              {nav.slice(0, 4).map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Button key={item.href} asChild variant={active ? "default" : "ghost"} size="sm">
                    <Link href={item.href}>
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </Link>
                  </Button>
                );
              })}
            </div>
          )}
          <div className={cn("flex items-center justify-end gap-2", minimal && "ml-auto hidden sm:flex")}>
            {!minimal && <SyncStatus />}
            {!minimal && <InstallButton />}
            {minimal && (
              <>
                <Button asChild variant="outline" size="sm" className="w-40">
                  <Link href="/login">Se connecter</Link>
                </Button>
                <Button asChild variant="outline" size="sm" className="w-40">
                  <Link href="/register">Créer un compte</Link>
                </Button>
              </>
            )}
            {!minimal && (
              <Button asChild variant={pathname === "/account" ? "default" : "outline"} size="sm" className="h-9 w-9 p-0" aria-label="Compte">
                <Link href="/account">
                  <UserRound className="h-4 w-4" />
                </Link>
              </Button>
            )}
          </div>
        </div>
        {minimal && mobileMenuOpen && (
          <div className="border-t border-border bg-background/98 px-4 py-3 sm:hidden">
            <div className="grid gap-2">
              <Button asChild variant="outline" className="w-full">
                <Link href="/login">Se connecter</Link>
              </Button>
              <Button asChild variant="outline" className="w-full">
                <Link href="/register">Créer un compte</Link>
              </Button>
            </div>
          </div>
        )}
      </header>

      {children}

      {!minimal && (
        <nav className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 backdrop-blur md:hidden">
          <div className="grid grid-cols-5">
            {nav.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium text-muted-foreground",
                    active && "text-primary"
                  )}
                >
                  <Icon className="h-5 w-5" />
                  {item.label}
                </Link>
              );
            })}
          </div>
        </nav>
      )}

      {!minimal && (
        <div className="fixed bottom-5 left-1/2 z-30 hidden max-w-[calc(100vw-2rem)] -translate-x-1/2 gap-2 overflow-x-auto rounded-lg border border-border bg-background p-2 shadow-soft md:flex xl:hidden">
          {nav.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Button key={item.href} asChild variant={active ? "default" : "ghost"} size="sm">
                <Link href={item.href}>
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              </Button>
            );
          })}
        </div>
      )}
    </div>
  );
}
