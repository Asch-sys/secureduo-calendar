import Link from "next/link";

import { cn } from "@/lib/utils";

export type TabLink = {
  href: string;
  label: string;
  active?: boolean;
};

export function LinkTabs({ tabs }: { tabs: TabLink[] }) {
  return (
    <div className="grid grid-cols-3 rounded-md border border-border bg-muted p-1">
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          className={cn(
            "rounded-sm px-3 py-2 text-center text-sm font-medium text-muted-foreground transition-colors",
            tab.active && "bg-background text-foreground shadow-sm"
          )}
        >
          {tab.label}
        </Link>
      ))}
    </div>
  );
}
