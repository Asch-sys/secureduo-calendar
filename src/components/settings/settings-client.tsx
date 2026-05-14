"use client";

import { type FormEvent, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus, Copy, LinkIcon, Loader2, LogOut, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/api/client";
import { isDeviceKeyUnavailable } from "@/lib/auth/client-session";
import { createEncryptedCalendar } from "@/lib/calendar/create-calendar-client";
import { CryptoService } from "@/lib/crypto/crypto-service";
import { decryptCalendarLabel, unlockCalendarKey } from "@/lib/crypto/calendar-keys";
import { keyring } from "@/lib/crypto/keyring";
import { clearLocalSecrets } from "@/lib/storage/indexed-db";
import type { PublicUser } from "@/lib/auth/session";
import type { CalendarApiRecord } from "@/lib/types";

type CalendarWithLabel = CalendarApiRecord & { label: string };
type CalendarResponse = { calendars: CalendarApiRecord[] };

export function SettingsClient({ user }: { user: PublicUser }) {
  const router = useRouter();
  const [calendars, setCalendars] = useState<CalendarWithLabel[]>([]);
  const [selectedCalendarId, setSelectedCalendarId] = useState("");
  const [inviteLink, setInviteLink] = useState("");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const selectedCalendar = calendars.find((calendar) => calendar.id === selectedCalendarId) ?? calendars[0];

  const load = useCallback(async () => {
    setError("");
    try {
      const response = await apiFetch<CalendarResponse>("/api/calendars");
      const labeled = await Promise.all(response.calendars.map(async (calendar) => ({ ...calendar, label: await decryptCalendarLabel(calendar) })));
      setCalendars(labeled);
      setSelectedCalendarId((current) => current || labeled[0]?.id || "");
    } catch (cause) {
      if (isDeviceKeyUnavailable(cause)) {
        setError("Reconnecte-toi pour recharger les clés de cet appareil.");
        return;
      }
      setError(cause instanceof Error ? cause.message : "Chargement impossible.");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function createInvite() {
    if (!selectedCalendar) return;
    setBusy(true);
    setError("");
    setCopied(false);

    try {
      const calendarKey = await unlockCalendarKey(selectedCalendar);
      const token = CryptoService.generateInviteSecret();
      const secret = CryptoService.generateInviteSecret();
      const encryptedCalendarKeyForInvite = await CryptoService.wrapCalendarKeyForInvite(calendarKey, secret, token);

      await apiFetch(`/api/calendars/${selectedCalendar.id}/invites`, {
        method: "POST",
        body: JSON.stringify({ token, encryptedCalendarKeyForInvite, expiresInHours: 72 }),
      });

      setInviteLink(`${window.location.origin}/invite/${token}#secret=${secret}`);
    } catch (cause) {
      if (isDeviceKeyUnavailable(cause)) {
        setError("Reconnecte-toi pour recharger les clés de cet appareil.");
        return;
      }
      setError(cause instanceof Error ? cause.message : "Invitation impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function createCalendar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setError("");

    try {
      if (!user.publicKey) throw new Error("Clé publique absente pour ce compte.");
      const name = String(new FormData(form).get("name") ?? "").trim() || "Nouveau calendrier";
      await createEncryptedCalendar(name, user.publicKey as JsonWebKey);
      form.reset();
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Création impossible.");
    } finally {
      setBusy(false);
    }
  }

  function importInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = String(new FormData(event.currentTarget).get("invite") ?? "").trim();
    if (value) window.location.href = value;
  }

  async function copyInvite() {
    await navigator.clipboard.writeText(inviteLink);
    setCopied(true);
  }

  async function logoutAndClear() {
    setBusy(true);
    await clearLocalSecrets().catch(() => undefined);
    keyring.clear();
    await apiFetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    router.push("/login");
  }

  return (
    <main className="mx-auto w-full max-w-screen-xl px-3 pb-28 pt-5 sm:px-4 lg:px-6 md:pb-32">
      <section className="mb-6">
        <h1 className="text-2xl font-semibold">Réglages</h1>
        <p className="text-sm text-muted-foreground">MVP limité à 2 personnes par calendrier.</p>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Créer un calendrier</CardTitle>
            <CardDescription>Ajoutez un calendrier personnel ou un calendrier à partager.</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-3" onSubmit={createCalendar}>
              <div className="space-y-2">
                <Label htmlFor="settings-calendar-name">Nom</Label>
                <Input id="settings-calendar-name" name="name" placeholder="Personnel, Famille, Travail..." />
              </div>
              <Button className="w-full" disabled={busy}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CalendarPlus className="h-4 w-4" />}
                Créer
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Importer un calendrier</CardTitle>
            <CardDescription>Collez un lien d’invitation reçu.</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-3" onSubmit={importInvite}>
              <div className="space-y-2">
                <Label htmlFor="settings-invite">Lien d’invitation</Label>
                <Input id="settings-invite" name="invite" placeholder="https://.../invite/...#secret=..." />
              </div>
              <Button className="w-full" variant="outline">
                <LinkIcon className="h-4 w-4" />
                Ouvrir l’invitation
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Invitation</CardTitle>
            <CardDescription>Copier le lien d’invitation d’un calendrier existant.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <select
              className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
              value={selectedCalendarId}
              onChange={(event) => setSelectedCalendarId(event.target.value)}
            >
              {calendars.map((calendar) => (
                <option key={calendar.id} value={calendar.id}>
                  {calendar.label}
                </option>
              ))}
            </select>
            <Button className="w-full" size="lg" onClick={createInvite} disabled={busy || !selectedCalendar}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              Créer un lien
            </Button>
            {inviteLink && (
              <div className="space-y-3 rounded-lg border border-border bg-muted p-3">
                <p className="break-all text-sm">{inviteLink}</p>
                <Button className="w-full" variant="outline" onClick={copyInvite}>
                  <Copy className="h-4 w-4" />
                  {copied ? "Lien copié" : "Copier le lien"}
                </Button>
              </div>
            )}
            {error && <p className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Session</CardTitle>
            <CardDescription>Effacer les clés locales sur cet appareil.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-2">
            <Button variant="outline" onClick={logoutAndClear} disabled={busy}>
              <LogOut className="h-4 w-4" />
              Se déconnecter
            </Button>
            <Button variant="destructive" onClick={logoutAndClear} disabled={busy}>
              <Trash2 className="h-4 w-4" />
              Effacer et sortir
            </Button>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
