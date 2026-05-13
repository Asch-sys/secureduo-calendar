"use client";

import { CheckCircle2, WifiOff } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { useOnlineStatus } from "@/hooks/use-online-status";

export function SyncStatus() {
  const online = useOnlineStatus();

  if (!online) {
    return (
      <Badge variant="warning" className="gap-1">
        <WifiOff className="h-3.5 w-3.5" />
        Hors ligne
      </Badge>
    );
  }

  return (
    <Badge variant="outline" className="hidden gap-1 sm:inline-flex">
      <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
      Synchronise
    </Badge>
  );
}
