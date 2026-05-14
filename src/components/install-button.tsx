"use client";

import { Download } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useInstallPrompt } from "@/hooks/use-install-prompt";

export function InstallButton() {
  const { canInstall, install } = useInstallPrompt();
  if (!canInstall) return null;

  return (
    <Button variant="outline" size="sm" className="min-w-32" onClick={install}>
      <Download className="h-4 w-4" />
      Installer
    </Button>
  );
}
