"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/api/client";
import { CryptoService } from "@/lib/crypto/crypto-service";
import { keyring } from "@/lib/crypto/keyring";
import { saveEncryptedPrivateKey } from "@/lib/storage/indexed-db";

type RegisterResponse = {
  user: {
    id: string;
    email: string;
    publicKey: JsonWebKey;
  };
};

export function RegisterForm() {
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
      const pair = (await CryptoService.generateUserKeyPair()) as CryptoKeyPair;
      const publicKey = await CryptoService.exportPublicKey(pair.publicKey);
      const encryptedPrivateKey = await CryptoService.encryptPrivateKey(pair.privateKey, password);

      const response = await apiFetch<RegisterResponse>("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({ email, password, publicKey, encryptedPrivateKey }),
      });

      await saveEncryptedPrivateKey(response.user.id, encryptedPrivateKey);
      keyring.setPrivateKey(pair.privateKey);
      router.push("/onboarding");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Impossible de créer le compte.");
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
        <Input id="password" name="password" type="password" autoComplete="new-password" minLength={10} required />
      </div>
      {error && <p className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
      <Button className="w-full" size="lg" disabled={busy}>
        {busy && <Loader2 className="h-4 w-4 animate-spin" />}
        Créer le compte
      </Button>
    </form>
  );
}
