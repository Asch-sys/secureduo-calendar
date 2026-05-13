"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CalendarPlus, CircleAlert, Plus, RefreshCw } from "lucide-react";

import { DeviceUnlock } from "@/components/device-unlock";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LinkTabs } from "@/components/ui/tabs";
import { apiFetch } from "@/lib/api/client";
import { CryptoService } from "@/lib/crypto/crypto-service";
import { decryptCalendarLabel, unlockCalendarKey } from "@/lib/crypto/calendar-keys";
import { cacheEncryptedEvents, loadCachedEncryptedEvents, saveLastSync } from "@/lib/storage/indexed-db";
import { flushOutbox } from "@/lib/storage/sync";
import type { PublicUser } from "@/lib/auth/session";
import type { CalendarApiRecord, DecryptedEvent, EncryptedEventApiRecord } from "@/lib/types";
import { formatDay, formatShortDateTime } from "@/lib/utils";
import { useOnlineStatus } from "@/hooks/use-online-status";

type Mode = "day" | "list" | "month";

type CalendarWithLabel = CalendarApiRecord & { label: string };

type CalendarResponse = { calendars: CalendarApiRecord[] };
type EventsResponse = { events: EncryptedEventApiRecord[] };

export function CalendarDashboard({ user, mode }: { user: PublicUser; mode: Mode }) {
  const online = useOnlineStatus();
  const [calendars, setCalendars] = useState<CalendarWithLabel[]>([]);
  const [selectedCalendarId, setSelectedCalendarId] = useState("");
  const [events, setEvents] = useState<DecryptedEvent[]>([]);
  const [busy, setBusy] = useState(true);
  const [needsUnlock, setNeedsUnlock] = useState(false);
  const [error, setError] = useState("");

  const selectedCalendar = calendars.find((calendar) => calendar.id === selectedCalendarId) ?? calendars[0];

  const load = useCallback(async () => {
    setBusy(true);
    setError("");
    setNeedsUnlock(false);

    try {
      await flushOutbox().catch(() => undefined);
      const calendarResponse = await apiFetch<CalendarResponse>("/api/calendars");
      const labeled = await Promise.all(
        calendarResponse.calendars.map(async (calendar) => ({
          ...calendar,
          label: await decryptCalendarLabel(calendar),
        }))
      );
      setCalendars(labeled);

      const active = labeled.find((calendar) => calendar.id === selectedCalendarId) ?? labeled[0];
      if (!active) {
        setEvents([]);
        return;
      }
      setSelectedCalendarId(active.id);

      let encryptedEvents: EncryptedEventApiRecord[] = [];
      try {
        const eventResponse = await apiFetch<EventsResponse>(`/api/calendars/${active.id}/events`);
        encryptedEvents = eventResponse.events;
        await cacheEncryptedEvents(active.id, encryptedEvents);
        await saveLastSync(active.id, new Date().toISOString());
      } catch (cause) {
        encryptedEvents = (await loadCachedEncryptedEvents(active.id)) as EncryptedEventApiRecord[];
      }

      const calendarKey = await unlockCalendarKey(active);
      const decrypted = await Promise.all(
        encryptedEvents
          .filter((event) => !event.deletedAt)
          .map(async (event) => {
            try {
              const fields = await CryptoService.decryptEvent(
                {
                  ciphertext: event.ciphertext,
                  iv: event.iv,
                  algorithmVersion: event.algorithmVersion,
                  aadVersion: event.aadVersion,
                  keyVersion: event.keyVersion,
                },
                calendarKey,
                { eventId: event.id, calendarId: event.calendarId, version: event.version }
              );
              return { ...event, ...fields };
            } catch {
              return { ...event, title: "Impossible de dechiffrer cet evenement.", decryptError: true };
            }
          })
      );
      setEvents(decrypted.sort((a, b) => a.startAt.localeCompare(b.startAt)));
    } catch (cause) {
      if (cause instanceof Error && cause.message.includes("deverrouille")) {
        setNeedsUnlock(true);
      } else {
        setError(cause instanceof Error ? cause.message : "Chargement impossible.");
      }
    } finally {
      setBusy(false);
    }
  }, [selectedCalendarId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (online) {
      flushOutbox().then(() => load()).catch(() => undefined);
    }
  }, [online, load]);

  const visibleEvents = useMemo(() => {
    if (mode !== "day") return events;
    const today = new Date().toISOString().slice(0, 10);
    return events.filter((event) => event.startAt.slice(0, 10) === today);
  }, [events, mode]);

  if (!busy && calendars.length === 0) {
    return (
      <main className="mx-auto w-full max-w-2xl px-4 pb-28 pt-8">
        <Card>
          <CardHeader>
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-md bg-secondary text-secondary-foreground">
              <CalendarPlus className="h-6 w-6" />
            </div>
            <CardTitle>Creer mon calendrier partage</CardTitle>
            <CardDescription>MVP limite a 2 personnes par calendrier.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild size="lg" className="w-full">
              <Link href="/onboarding">Commencer</Link>
            </Button>
          </CardContent>
        </Card>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pb-28 pt-5 md:pb-32">
      <section className="mb-5 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          <p className="text-sm font-medium text-primary">{selectedCalendar?.label ?? "Agenda"}</p>
          <h1 className="text-2xl font-semibold tracking-normal md:text-3xl">
            {mode === "day" ? "Aujourd'hui" : mode === "month" ? "Mois" : "Liste"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {online ? "Synchronise." : "Hors ligne, synchronisation plus tard."}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="icon" onClick={load} aria-label="Actualiser">
            <RefreshCw className="h-4 w-4" />
          </Button>
          <Button asChild>
            <Link href="/event/new">
              <Plus className="h-4 w-4" />
              Ajouter
            </Link>
          </Button>
        </div>
      </section>

      <div className="mb-4 grid gap-3 md:grid-cols-[minmax(0,1fr)_280px]">
        <LinkTabs
          tabs={[
            { href: "/calendar/day", label: "Aujourd'hui", active: mode === "day" },
            { href: "/calendar", label: "Liste", active: mode === "list" },
            { href: "/calendar/month", label: "Mois", active: mode === "month" },
          ]}
        />
        {calendars.length > 1 && (
          <select
            className="h-11 rounded-md border border-input bg-background px-3 text-sm"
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
      </div>

      {needsUnlock && <DeviceUnlock userId={user.id} onUnlocked={load} />}
      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          <CircleAlert className="h-4 w-4" />
          {error}
        </div>
      )}

      {mode === "month" ? <MonthView events={events} /> : <EventList events={visibleEvents} busy={busy} />}
    </main>
  );
}

function EventList({ events, busy }: { events: DecryptedEvent[]; busy: boolean }) {
  if (busy) return <p className="rounded-lg border border-border bg-card p-5 text-sm text-muted-foreground">Chargement...</p>;
  if (events.length === 0) return <p className="rounded-lg border border-border bg-card p-5 text-sm text-muted-foreground">Aucun evenement.</p>;

  return (
    <div className="grid gap-3">
      {events.map((event) => (
        <Link
          key={event.id}
          href={`/event/${event.id}/edit?calendarId=${event.calendarId}`}
          className="grid gap-2 rounded-lg border border-border bg-card p-4 transition-colors hover:border-primary/40"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-base font-semibold">{event.title}</p>
              <p className="text-sm text-muted-foreground">{formatShortDateTime(event.startAt)}</p>
            </div>
            {event.decryptError && <CircleAlert className="h-5 w-5 shrink-0 text-amber-600" />}
          </div>
          {event.location && <p className="truncate text-sm text-muted-foreground">{event.location}</p>}
        </Link>
      ))}
    </div>
  );
}

function MonthView({ events }: { events: DecryptedEvent[] }) {
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth(), 1);
  const last = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const days = Array.from({ length: last.getDate() }, (_, index) => new Date(now.getFullYear(), now.getMonth(), index + 1));

  return (
    <div className="grid gap-3 md:grid-cols-7">
      {days.map((day) => {
        const iso = day.toISOString().slice(0, 10);
        const dayEvents = events.filter((event) => event.startAt.slice(0, 10) === iso);
        return (
          <div key={iso} className="min-h-28 rounded-lg border border-border bg-card p-3">
            <p className="mb-2 text-sm font-semibold capitalize">{day.getDate() === first.getDate() ? formatDay(day) : day.getDate()}</p>
            <div className="space-y-1">
              {dayEvents.slice(0, 3).map((event) => (
                <Link key={event.id} href={`/event/${event.id}/edit?calendarId=${event.calendarId}`} className="block truncate rounded-sm bg-accent px-2 py-1 text-xs text-accent-foreground">
                  {event.title}
                </Link>
              ))}
              {dayEvents.length > 3 && <p className="text-xs text-muted-foreground">+{dayEvents.length - 3}</p>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
