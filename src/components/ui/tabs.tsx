import Link from "next/link";

import { cn } from "@/lib/utils";

export type TabLink = {
  href: string;
  label: string;
  active?: boolean;
};

export function LinkTabs({ tabs }: { tabs: TabLink[] }) {
  return (
    <div className="grid h-10 min-w-0 rounded-md border border-border bg-muted p-1" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          className={cn(
            "flex min-w-0 items-center justify-center truncate rounded-sm px-2 text-center text-sm font-medium text-muted-foreground transition-colors sm:px-3",
            tab.active && "bg-background text-foreground shadow-sm"
          )}
        >
          {tab.label}
        </Link>
      ))}
    </div>
  );
}
