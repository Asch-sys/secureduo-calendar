"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, LogOut, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api/client";
import { keyring } from "@/lib/crypto/keyring";
import { clearLocalSecrets } from "@/lib/storage/indexed-db";

export function AccountActions() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function logout(clearKeys: boolean) {
    setBusy(true);
    if (clearKeys) {
      await clearLocalSecrets().catch(() => undefined);
      keyring.clear();
    }
    await apiFetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    router.push("/login");
  }

  return (
    <div className="grid gap-2">
      <Button variant="outline" onClick={() => logout(false)} disabled={busy}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
        Se déconnecter
      </Button>
      <Button variant="destructive" onClick={() => logout(true)} disabled={busy}>
        <Trash2 className="h-4 w-4" />
        Effacer et sortir
      </Button>
    </div>
  );
}
