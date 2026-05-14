"use client";

import { CheckCircle2, WifiOff } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { useOnlineStatus } from "@/hooks/use-online-status";

export function SyncStatus() {
  const online = useOnlineStatus();

  if (!online) {
    return (
      <Badge variant="warning" className="h-9 min-w-32 justify-center gap-1 rounded-md px-3 text-sm">
        <WifiOff className="h-3.5 w-3.5" />
        Hors ligne
      </Badge>
    );
  }

  return (
    <Badge variant="outline" className="hidden h-9 min-w-32 justify-center gap-1 rounded-md px-3 text-sm sm:inline-flex">
      <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
      Synchronisé
    </Badge>
  );
}
