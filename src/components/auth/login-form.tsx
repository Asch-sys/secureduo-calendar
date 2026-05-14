"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/api/client";
import { CryptoService, type EncryptedPrivateKeyRecord } from "@/lib/crypto/crypto-service";
import { keyring } from "@/lib/crypto/keyring";
import { loadEncryptedPrivateKey, saveEncryptedPrivateKey } from "@/lib/storage/indexed-db";

type LoginResponse = {
  user: {
    id: string;
    email: string;
    publicKey: JsonWebKey;
    encryptedPrivateKey: EncryptedPrivateKeyRecord | null;
  };
};

export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");

    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "");
    const password = String(form.get("password") ?? "");

    try {
      const response = await apiFetch<LoginResponse>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });

      let encryptedPrivateKey = await loadEncryptedPrivateKey(response.user.id);
      if (!encryptedPrivateKey && response.user.encryptedPrivateKey) {
        encryptedPrivateKey = response.user.encryptedPrivateKey;
        await saveEncryptedPrivateKey(response.user.id, encryptedPrivateKey);
      }

      if (encryptedPrivateKey) {
        const privateKey = await CryptoService.decryptPrivateKey(encryptedPrivateKey, password);
        keyring.setPrivateKey(privateKey);
        if (!response.user.encryptedPrivateKey) {
          await apiFetch("/api/users/me/recovery-key", {
            method: "PATCH",
            body: JSON.stringify({ encryptedPrivateKey }),
          }).catch(() => undefined);
        }
      } else {
        setError("Ce compte n’a pas encore de clé de récupération serveur. Il faut se reconnecter une fois depuis l’ancien navigateur ou recréer le compte.");
        return;
      }

      router.replace("/calendar");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Connexion impossible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={onSubmit}>
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required />
      </div>
      <div className="space-y-2">
        <Label htmlFor="password">Mot de passe</Label>
        <Input id="password" name="password" type="password" autoComplete="current-password" required />
      </div>
      <p className="text-xs text-muted-foreground">La session expire automatiquement après 1 heure.</p>
      {error && <p className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
      <Button className="w-full" size="lg" disabled={busy}>
        {busy && <Loader2 className="h-4 w-4 animate-spin" />}
        Se connecter
      </Button>
    </form>
  );
}
