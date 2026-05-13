"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, Loader2, LogOut, Trash2 } from "lucide-react";

import { DeviceUnlock } from "@/components/device-unlock";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { apiFetch } from "@/lib/api/client";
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
  const [needsUnlock, setNeedsUnlock] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const selectedCalendar = calendars.find((calendar) => calendar.id === selectedCalendarId) ?? calendars[0];

  async function load() {
    setError("");
    setNeedsUnlock(false);
    try {
      const response = await apiFetch<CalendarResponse>("/api/calendars");
      const labeled = await Promise.all(response.calendars.map(async (calendar) => ({ ...calendar, label: await decryptCalendarLabel(calendar) })));
      setCalendars(labeled);
      setSelectedCalendarId((current) => current || labeled[0]?.id || "");
    } catch (cause) {
      if (cause instanceof Error && cause.message.includes("deverrouille")) setNeedsUnlock(true);
      else setError(cause instanceof Error ? cause.message : "Chargement impossible.");
    }
  }

  useEffect(() => {
    load();
  }, []);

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
      if (cause instanceof Error && cause.message.includes("deverrouille")) setNeedsUnlock(true);
      else setError(cause instanceof Error ? cause.message : "Invitation impossible.");
    } finally {
      setBusy(false);
    }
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
    <main className="mx-auto w-full max-w-3xl px-4 pb-28 pt-8 md:pb-32">
      <section className="mb-6">
        <h1 className="text-2xl font-semibold">Reglages</h1>
        <p className="text-sm text-muted-foreground">MVP limite a 2 personnes par calendrier.</p>
      </section>

      <div className="grid gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Invitation</CardTitle>
            <CardDescription>Copier le lien d&apos;invitation.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {calendars.length > 1 && (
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
            )}
            {needsUnlock && <DeviceUnlock userId={user.id} onUnlocked={load} />}
            <Button className="w-full" size="lg" onClick={createInvite} disabled={busy || !selectedCalendar}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              Creer un lien
            </Button>
            {inviteLink && (
              <div className="space-y-3 rounded-lg border border-border bg-muted p-3">
                <p className="break-all text-sm">{inviteLink}</p>
                <Button className="w-full" variant="outline" onClick={copyInvite}>
                  <Copy className="h-4 w-4" />
                  {copied ? "Lien copie" : "Copier le lien"}
                </Button>
              </div>
            )}
            {error && <p className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Session</CardTitle>
            <CardDescription>Effacer les cles locales sur cet appareil.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-2">
            <Button variant="outline" onClick={logoutAndClear} disabled={busy}>
              <LogOut className="h-4 w-4" />
              Se deconnecter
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
