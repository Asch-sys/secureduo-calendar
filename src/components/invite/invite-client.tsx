"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, ShieldCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { apiFetch } from "@/lib/api/client";
import { CryptoService } from "@/lib/crypto/crypto-service";
import { keyring } from "@/lib/crypto/keyring";

type MeResponse = {
  user: null | {
    id: string;
    email: string;
    publicKey: JsonWebKey;
  };
};

type InviteResponse = {
  invite: {
    calendarId: string;
    role: string;
    encryptedCalendarKeyForInvite: string;
    expiresAt: string;
  };
};

export function InviteClient({ token }: { token: string }) {
  const router = useRouter();
  const [secret, setSecret] = useState("");
  const [invite, setInvite] = useState<InviteResponse["invite"] | null>(null);
  const [user, setUser] = useState<MeResponse["user"]>(null);
  const [busy, setBusy] = useState(true);
  const [accepting, setAccepting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    setSecret(params.get("secret") ?? "");

    Promise.all([
      apiFetch<InviteResponse>(`/api/invites/${token}`).then((response) => setInvite(response.invite)),
      apiFetch<MeResponse>("/api/auth/me").then((response) => setUser(response.user)),
    ])
      .catch((cause) => setError(cause instanceof Error ? cause.message : "Invitation invalide."))
      .finally(() => setBusy(false));
  }, [token]);

  async function acceptInvite() {
    if (!invite || !user?.publicKey) return;
    setAccepting(true);
    setError("");

    try {
      if (!secret) throw new Error("Le lien complet est requis.");
      const calendarKey = await CryptoService.unwrapCalendarKeyFromInvite(invite.encryptedCalendarKeyForInvite, secret, token);
      const wrappedCalendarKey = await CryptoService.wrapCalendarKeyForPublicKey(user.publicKey, calendarKey);
      await apiFetch(`/api/invites/${token}/accept`, {
        method: "POST",
        body: JSON.stringify({ wrappedCalendarKey }),
      });
      keyring.setCalendarKey(invite.calendarId, calendarKey);
      router.push("/calendar");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Impossible d'accepter l'invitation.");
    } finally {
      setAccepting(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-xl items-center px-3 py-8 sm:px-4 sm:py-10">
      <Card className="w-full">
        <CardHeader>
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-md bg-accent text-accent-foreground">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <CardTitle>Invitation SecureDuo</CardTitle>
          <CardDescription>MVP limité à 2 personnes par calendrier.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {busy && <p className="text-sm text-muted-foreground">Vérification...</p>}
          {!busy && !secret && (
            <p className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
              Le lien doit contenir la partie après #secret=.
            </p>
          )}
          {!busy && !user && (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">Connectez-vous, puis rouvrez ce lien complet.</p>
              <div className="grid gap-2 sm:grid-cols-2">
                <Button asChild>
                  <Link href="/login">Se connecter</Link>
                </Button>
                <Button asChild variant="outline">
                  <Link href="/register">Créer un compte</Link>
                </Button>
              </div>
            </div>
          )}
          {user && invite && (
            <Button className="w-full" size="lg" onClick={acceptInvite} disabled={accepting || !secret}>
              {accepting && <Loader2 className="h-4 w-4 animate-spin" />}
              Accepter l&apos;invitation
            </Button>
          )}
          {error && <p className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
          <p className="text-xs text-muted-foreground">
            Toute personne ayant le lien complet peut rejoindre avant expiration.
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
