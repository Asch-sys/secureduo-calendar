"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { CalendarPlus, Copy, Loader2, Send } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/api/client";
import { CryptoService } from "@/lib/crypto/crypto-service";
import { keyring } from "@/lib/crypto/keyring";
import type { PublicUser } from "@/lib/auth/session";

type CalendarCreateResponse = {
  calendar: {
    id: string;
    wrappedCalendarKey: string;
    keyVersion: number;
  };
};

type InviteResponse = {
  invite: {
    token: string;
    expiresAt: string;
    warning: string;
  };
};

export function OnboardingClient({ user }: { user: PublicUser }) {
  const [calendarId, setCalendarId] = useState("");
  const [busy, setBusy] = useState(false);
  const [inviteBusy, setInviteBusy] = useState(false);
  const [error, setError] = useState("");
  const [inviteLink, setInviteLink] = useState("");
  const [copied, setCopied] = useState(false);

  async function createCalendar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");

    const name = String(new FormData(event.currentTarget).get("name") ?? "Agenda partage");
    const id = crypto.randomUUID();

    try {
      if (!user.publicKey) throw new Error("Cle publique absente pour ce compte.");

      const calendarKey = await CryptoService.generateCalendarKey();
      const encryptedName = await CryptoService.encryptCalendarName(name, calendarKey, { calendarId: id, keyVersion: 1 });
      const wrappedCalendarKey = await CryptoService.wrapCalendarKeyForPublicKey(user.publicKey as JsonWebKey, calendarKey);

      const response = await apiFetch<CalendarCreateResponse>("/api/calendars", {
        method: "POST",
        body: JSON.stringify({
          id,
          nameCiphertext: encryptedName.ciphertext,
          nameIv: encryptedName.iv,
          algorithmVersion: encryptedName.algorithmVersion,
          keyVersion: encryptedName.keyVersion,
          wrappedCalendarKey,
        }),
      });

      keyring.setCalendarKey(response.calendar.id, calendarKey);
      setCalendarId(response.calendar.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Creation impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function createInvite() {
    setInviteBusy(true);
    setError("");
    setCopied(false);

    try {
      const calendarKey = keyring.getCalendarKey(calendarId);
      if (!calendarKey) throw new Error("Agenda non disponible sur cet appareil.");

      const token = CryptoService.generateInviteSecret();
      const secret = CryptoService.generateInviteSecret();
      const encryptedCalendarKeyForInvite = await CryptoService.wrapCalendarKeyForInvite(calendarKey, secret, token);

      await apiFetch<InviteResponse>(`/api/calendars/${calendarId}/invites`, {
        method: "POST",
        body: JSON.stringify({
          token,
          encryptedCalendarKeyForInvite,
          expiresInHours: 72,
        }),
      });

      setInviteLink(`${window.location.origin}/invite/${token}#secret=${secret}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Invitation impossible.");
    } finally {
      setInviteBusy(false);
    }
  }

  async function copyInvite() {
    await navigator.clipboard.writeText(inviteLink);
    setCopied(true);
  }

  return (
    <main className="mx-auto w-full max-w-2xl px-4 pb-28 pt-8 md:pb-32">
      {!calendarId ? (
        <Card>
          <CardHeader>
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-md bg-secondary text-secondary-foreground">
              <CalendarPlus className="h-6 w-6" />
            </div>
            <CardTitle>Creer mon calendrier partage</CardTitle>
            <CardDescription>MVP limite a 2 personnes par calendrier.</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={createCalendar}>
              <div className="space-y-2">
                <Label htmlFor="name">Nom du calendrier</Label>
                <Input id="name" name="name" defaultValue="Notre agenda" required />
              </div>
              {error && <p className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
              <Button className="w-full" size="lg" disabled={busy}>
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                Creer
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-md bg-accent text-accent-foreground">
              <Send className="h-6 w-6" />
            </div>
            <CardTitle>Inviter une personne</CardTitle>
            <CardDescription>Copiez le lien et envoyez-le vous-meme.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button className="w-full" size="lg" onClick={createInvite} disabled={inviteBusy}>
              {inviteBusy && <Loader2 className="h-4 w-4 animate-spin" />}
              Creer un lien d&apos;invitation
            </Button>
            {inviteLink && (
              <div className="space-y-3 rounded-lg border border-border bg-muted p-3">
                <p className="break-all text-sm">{inviteLink}</p>
                <Button className="w-full" variant="outline" onClick={copyInvite}>
                  <Copy className="h-4 w-4" />
                  {copied ? "Lien copie" : "Copier le lien d'invitation"}
                </Button>
                <p className="text-xs text-muted-foreground">
                  Toute personne ayant ce lien complet peut rejoindre avant expiration.
                </p>
              </div>
            )}
            {error && <p className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
            <Button asChild variant="ghost" className="w-full">
              <Link href="/calendar">Voir mon agenda</Link>
            </Button>
          </CardContent>
        </Card>
      )}
    </main>
  );
}
