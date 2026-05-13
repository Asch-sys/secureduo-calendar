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
import { loadEncryptedPrivateKey } from "@/lib/storage/indexed-db";

type LoginResponse = {
  user: {
    id: string;
    email: string;
    publicKey: JsonWebKey;
  };
};

export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");

    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "");
    const password = String(form.get("password") ?? "");
    const remember = form.get("remember") === "on";

    try {
      const response = await apiFetch<LoginResponse>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password, remember }),
      });

      const encryptedPrivateKey = await loadEncryptedPrivateKey(response.user.id);
      if (encryptedPrivateKey) {
        const privateKey = await CryptoService.decryptPrivateKey(encryptedPrivateKey, password);
        keyring.setPrivateKey(privateKey);
      } else {
        setNotice("Cet appareil devra etre deverrouille pour lire les agendas existants.");
      }

      router.push("/calendar");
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
      <label className="flex items-center gap-3 text-sm text-muted-foreground">
        <input className="h-5 w-5 accent-teal-700" type="checkbox" name="remember" defaultChecked />
        Rester connecte
      </label>
      {notice && <p className="rounded-md bg-accent p-3 text-sm text-accent-foreground">{notice}</p>}
      {error && <p className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
      <Button className="w-full" size="lg" disabled={busy}>
        {busy && <Loader2 className="h-4 w-4 animate-spin" />}
        Se connecter
      </Button>
    </form>
  );
}
