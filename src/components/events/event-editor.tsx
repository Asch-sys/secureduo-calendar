"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, Save, Trash2 } from "lucide-react";

import { DeviceUnlock } from "@/components/device-unlock";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch } from "@/lib/api/client";
import { CryptoService, type SensitiveEventFields } from "@/lib/crypto/crypto-service";
import { decryptCalendarLabel, unlockCalendarKey } from "@/lib/crypto/calendar-keys";
import { enqueueOutbox } from "@/lib/storage/indexed-db";
import type { PublicUser } from "@/lib/auth/session";
import type { CalendarApiRecord, DecryptedEvent, EncryptedEventApiRecord } from "@/lib/types";
import { toIsoDateInput } from "@/lib/utils";
import { useOnlineStatus } from "@/hooks/use-online-status";

type Mode = "new" | "edit";
type CalendarWithLabel = CalendarApiRecord & { label: string };
type CalendarResponse = { calendars: CalendarApiRecord[] };
type EventsResponse = { events: EncryptedEventApiRecord[] };

export function EventEditor({ user, mode, eventId }: { user: PublicUser; mode: Mode; eventId?: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const online = useOnlineStatus();
  const [calendars, setCalendars] = useState<CalendarWithLabel[]>([]);
  const [selectedCalendarId, setSelectedCalendarId] = useState(searchParams.get("calendarId") ?? "");
  const [loadedEvent, setLoadedEvent] = useState<DecryptedEvent | null>(null);
  const [needsUnlock, setNeedsUnlock] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [defaultTimes] = useState(() => {
    const start = new Date();
    const end = new Date(start.getTime() + 60 * 60 * 1000);
    return {
      start: toIsoDateInput(start),
      end: toIsoDateInput(end),
    };
  });

  const selectedCalendar = calendars.find((calendar) => calendar.id === selectedCalendarId) ?? calendars[0];

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    setNeedsUnlock(false);

    try {
      const calendarResponse = await apiFetch<CalendarResponse>("/api/calendars");
      const labeled = await Promise.all(
        calendarResponse.calendars.map(async (calendar) => ({
          ...calendar,
          label: await decryptCalendarLabel(calendar),
        }))
      );
      setCalendars(labeled);
      const active = labeled.find((calendar) => calendar.id === selectedCalendarId) ?? labeled[0];
      if (!active) return;
      setSelectedCalendarId(active.id);

      if (mode === "edit" && eventId) {
        const key = await unlockCalendarKey(active);
        const eventsResponse = await apiFetch<EventsResponse>(`/api/calendars/${active.id}/events`);
        const encrypted = eventsResponse.events.find((event) => event.id === eventId && !event.deletedAt);
        if (!encrypted) throw new Error("Evenement introuvable.");
        const fields = await CryptoService.decryptEvent(
          {
            ciphertext: encrypted.ciphertext,
            iv: encrypted.iv,
            algorithmVersion: encrypted.algorithmVersion,
            aadVersion: encrypted.aadVersion,
            keyVersion: encrypted.keyVersion,
          },
          key,
          { eventId: encrypted.id, calendarId: encrypted.calendarId, version: encrypted.version }
        );
        setLoadedEvent({ ...encrypted, ...fields });
      }
    } catch (cause) {
      if (cause instanceof Error && cause.message.includes("deverrouille")) {
        setNeedsUnlock(true);
      } else {
        setError(cause instanceof Error ? cause.message : "Chargement impossible.");
      }
    } finally {
      setLoading(false);
    }
  }, [eventId, mode, selectedCalendarId]);

  useEffect(() => {
    load();
  }, [load]);

  async function encryptedPayloadFromForm(form: FormData, id: string, version: number) {
    if (!selectedCalendar) throw new Error("Aucun calendrier disponible.");
    const key = await unlockCalendarKey(selectedCalendar);
    const fields: SensitiveEventFields = {
      title: String(form.get("title") ?? "").trim(),
      description: String(form.get("description") ?? "").trim() || undefined,
      location: String(form.get("location") ?? "").trim() || undefined,
      notes: String(form.get("notes") ?? "").trim() || undefined,
    };
    const encrypted = await CryptoService.encryptEvent(fields, key, { eventId: id, calendarId: selectedCalendar.id, version });
    const startAt = new Date(String(form.get("startAt"))).toISOString();
    const endAt = new Date(String(form.get("endAt"))).toISOString();
    return {
      id,
      ciphertext: encrypted.ciphertext,
      iv: encrypted.iv,
      algorithmVersion: encrypted.algorithmVersion,
      aadVersion: encrypted.aadVersion,
      keyVersion: encrypted.keyVersion,
      startAt,
      endAt,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      allDay: form.get("allDay") === "on",
      version,
    };
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");

    const form = new FormData(event.currentTarget);
    const id = loadedEvent?.id ?? crypto.randomUUID();
    const version = loadedEvent ? loadedEvent.version + 1 : 1;

    try {
      const payload = await encryptedPayloadFromForm(form, id, version);
      const url = `/api/calendars/${selectedCalendar.id}/events/${id}`;

      if (!online) {
        await enqueueOutbox({ method: "PUT", url, body: payload });
        router.push("/calendar");
        return;
      }

      try {
        await apiFetch(url, { method: "PUT", body: JSON.stringify(payload) });
      } catch (cause) {
        if (cause instanceof Error && cause.message.includes("Conflit")) {
          const conflictId = crypto.randomUUID();
          const conflictPayload = await encryptedPayloadFromForm(form, conflictId, 1);
          await apiFetch(`/api/calendars/${selectedCalendar.id}/events/${conflictId}`, {
            method: "PUT",
            body: JSON.stringify(conflictPayload),
          });
        } else {
          throw cause;
        }
      }

      router.push("/calendar");
    } catch (cause) {
      if (cause instanceof Error && cause.message.includes("deverrouille")) {
        setNeedsUnlock(true);
      } else if (!online) {
        setError("Hors ligne, impossible de preparer cet evenement.");
      } else {
        setError(cause instanceof Error ? cause.message : "Enregistrement impossible.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function deleteEvent() {
    if (!selectedCalendar || !loadedEvent) return;
    setBusy(true);
    setError("");

    try {
      const url = `/api/calendars/${selectedCalendar.id}/events/${loadedEvent.id}`;
      if (!online) {
        await enqueueOutbox({ method: "DELETE", url });
      } else {
        await apiFetch(url, { method: "DELETE" });
      }
      router.push("/calendar");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Suppression impossible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-2xl px-4 pb-28 pt-8 md:pb-32">
      <Card>
        <CardHeader>
          <CardTitle>{mode === "new" ? "Ajouter un evenement" : "Modifier l'evenement"}</CardTitle>
          <CardDescription>{online ? "Les details seront proteges avant l'envoi." : "Hors ligne, synchronisation plus tard."}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {needsUnlock && <DeviceUnlock userId={user.id} onUnlocked={load} />}
          {error && <p className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
          {loading ? (
            <p className="text-sm text-muted-foreground">Chargement...</p>
          ) : (
            <form className="space-y-4" onSubmit={onSubmit}>
              {calendars.length > 1 && (
                <div className="space-y-2">
                  <Label htmlFor="calendar">Calendrier</Label>
                  <select
                    id="calendar"
                    className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={selectedCalendar?.id ?? ""}
                    onChange={(event) => setSelectedCalendarId(event.target.value)}
                  >
                    {calendars.map((calendar) => (
                      <option key={calendar.id} value={calendar.id}>
                        {calendar.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="title">Titre</Label>
                <Input id="title" name="title" defaultValue={loadedEvent?.title ?? ""} required />
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="startAt">Debut</Label>
                  <Input id="startAt" name="startAt" type="datetime-local" defaultValue={loadedEvent ? toIsoDateInput(new Date(loadedEvent.startAt)) : defaultTimes.start} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="endAt">Fin</Label>
                  <Input id="endAt" name="endAt" type="datetime-local" defaultValue={loadedEvent ? toIsoDateInput(new Date(loadedEvent.endAt)) : defaultTimes.end} required />
                </div>
              </div>
              <label className="flex items-center gap-3 text-sm text-muted-foreground">
                <input className="h-5 w-5 accent-teal-700" type="checkbox" name="allDay" defaultChecked={loadedEvent?.allDay ?? false} />
                Toute la journee
              </label>
              <div className="space-y-2">
                <Label htmlFor="location">Lieu</Label>
                <Input id="location" name="location" defaultValue={loadedEvent?.location ?? ""} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea id="description" name="description" defaultValue={loadedEvent?.description ?? ""} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="notes">Notes</Label>
                <Textarea id="notes" name="notes" defaultValue={loadedEvent?.notes ?? ""} />
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button className="flex-1" size="lg" disabled={busy || !selectedCalendar}>
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Enregistrer
                </Button>
                {loadedEvent && (
                  <Button type="button" variant="destructive" size="lg" onClick={deleteEvent} disabled={busy}>
                    <Trash2 className="h-4 w-4" />
                    Supprimer
                  </Button>
                )}
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
