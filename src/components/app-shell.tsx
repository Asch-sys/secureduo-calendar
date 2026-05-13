"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, Plus, Settings, ShieldCheck } from "lucide-react";

import { InstallButton } from "@/components/install-button";
import { SyncStatus } from "@/components/sync-status";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const nav = [
  { href: "/calendar", label: "Agenda", icon: CalendarDays },
  { href: "/event/new", label: "Ajouter", icon: Plus },
  { href: "/settings", label: "Reglages", icon: Settings },
  { href: "/security", label: "Securite", icon: ShieldCheck },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const minimal = pathname === "/login" || pathname === "/register";

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-border bg-background/92 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4">
          <Link href="/calendar" className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <CalendarDays className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-base font-semibold">SecureDuo</p>
              <p className="truncate text-xs text-muted-foreground">Agenda protege</p>
            </div>
          </Link>
          <div className="flex items-center gap-2">
            <SyncStatus />
            <InstallButton />
          </div>
        </div>
      </header>

      {children}

      {!minimal && (
        <nav className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 backdrop-blur md:hidden">
          <div className="grid grid-cols-4">
            {nav.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href || (item.href === "/calendar" && pathname.startsWith("/calendar"));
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
        <div className="fixed bottom-5 left-1/2 z-30 hidden -translate-x-1/2 gap-2 rounded-lg border border-border bg-background p-2 shadow-soft md:flex">
          {nav.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || (item.href === "/calendar" && pathname.startsWith("/calendar"));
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
