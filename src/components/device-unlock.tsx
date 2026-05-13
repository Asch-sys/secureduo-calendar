"use client";

import { FormEvent, useState } from "react";
import { KeyRound, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CryptoService } from "@/lib/crypto/crypto-service";
import { keyring } from "@/lib/crypto/keyring";
import { loadEncryptedPrivateKey } from "@/lib/storage/indexed-db";

export function DeviceUnlock({ userId, onUnlocked }: { userId: string; onUnlocked: () => void }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get("password") ?? "");
    setBusy(true);
    setError("");

    try {
      const encryptedPrivateKey = await loadEncryptedPrivateKey(userId);
      if (!encryptedPrivateKey) {
        throw new Error("Aucune cle protegee sur cet appareil.");
      }
      const privateKey = await CryptoService.decryptPrivateKey(encryptedPrivateKey, password);
      keyring.setPrivateKey(privateKey);
      onUnlocked();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Deverrouillage impossible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="space-y-3 rounded-lg border border-border bg-card p-4" onSubmit={onSubmit}>
      <div className="flex items-center gap-2 text-sm font-semibold">
        <KeyRound className="h-4 w-4 text-primary" />
        Deverrouiller cet appareil
      </div>
      <div className="space-y-2">
        <Label htmlFor="unlock-password">Mot de passe</Label>
        <Input id="unlock-password" name="password" type="password" autoComplete="current-password" required />
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <Button className="w-full" disabled={busy}>
        {busy && <Loader2 className="h-4 w-4 animate-spin" />}
        Deverrouiller
      </Button>
    </form>
  );
}
