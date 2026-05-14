"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { CalendarPlus, ExternalLink, LinkIcon, Loader2, Trash2, Users } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/api/client";
import { createEncryptedCalendar } from "@/lib/calendar/create-calendar-client";
import { decryptCalendarLabel } from "@/lib/crypto/calendar-keys";
import type { PublicUser } from "@/lib/auth/session";
import type { CalendarApiRecord } from "@/lib/types";

type CalendarWithLabel = CalendarApiRecord & { label: string };
type CalendarResponse = { calendars: CalendarApiRecord[] };

export function CalendarsClient({ user }: { user: PublicUser }) {
  const [calendars, setCalendars] = useState<CalendarWithLabel[]>([]);
  const [busy, setBusy] = useState(false);
  const [deletingId, setDeletingId] = useState("");
  const [error, setError] = useState("");

  async function load() {
    setError("");
    const response = await apiFetch<CalendarResponse>("/api/calendars");
    const labeled = await Promise.all(response.calendars.map(async (calendar) => ({ ...calendar, label: await decryptCalendarLabel(calendar) })));
    setCalendars(labeled);
  }

  useEffect(() => {
    load().catch((cause) => setError(cause instanceof Error ? cause.message : "Chargement impossible."));
  }, []);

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

  async function deleteCalendar(calendar: CalendarWithLabel) {
    const confirmed = window.confirm(`Supprimer "${calendar.label}" ? Tous les événements de ce calendrier seront supprimés.`);
    if (!confirmed) return;

    setDeletingId(calendar.id);
    setError("");

    try {
      await apiFetch(`/api/calendars/${calendar.id}`, { method: "DELETE" });
      setCalendars((current) => current.filter((item) => item.id !== calendar.id));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Suppression impossible.");
    } finally {
      setDeletingId("");
    }
  }

  function importInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = String(new FormData(event.currentTarget).get("invite") ?? "").trim();
    if (!value) return;
    window.location.href = value;
  }

  return (
    <main className="mx-auto w-full max-w-screen-2xl px-3 pb-28 pt-5 sm:px-4 lg:px-6 md:pb-32">
      <section className="mb-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-end">
        <div>
          <p className="text-sm font-medium text-primary">Organisation</p>
          <h1 className="text-3xl font-semibold tracking-normal">Mes calendriers</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Vous pouvez avoir plusieurs calendriers personnels et plusieurs calendriers partagés. Chaque calendrier partagé reste limité à deux personnes dans ce MVP.
          </p>
        </div>
        <Button asChild size="lg" className="w-full lg:w-auto">
          <Link href="/event/new">
            <CalendarPlus className="h-4 w-4" />
            Ajouter un événement
          </Link>
        </Button>
      </section>

      {error && <p className="mb-4 rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
          {calendars.map((calendar) => (
            <Card key={calendar.id}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-primary" />
                  {calendar.label}
                </CardTitle>
                <CardDescription>{calendar.role === "owner" ? "Personnel ou créé par vous" : "Partagé avec vous"}</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-2">
                <Button asChild variant="outline">
                  <Link href={`/calendar?calendarId=${calendar.id}`}>
                    <ExternalLink className="h-4 w-4" />
                    Voir ce calendrier
                  </Link>
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => deleteCalendar(calendar)}
                  disabled={deletingId === calendar.id || calendar.role !== "owner"}
                >
                  {deletingId === calendar.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                  Supprimer
                </Button>
                {calendar.role !== "owner" && <p className="text-xs text-muted-foreground">Seul le propriétaire peut supprimer ce calendrier.</p>}
              </CardContent>
            </Card>
          ))}
          {calendars.length === 0 && <p className="rounded-lg border border-border bg-card p-5 text-sm text-muted-foreground">Aucun calendrier pour le moment.</p>}
        </div>

        <div className="grid gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Créer un calendrier</CardTitle>
              <CardDescription>Personnel ou prêt à partager plus tard.</CardDescription>
            </CardHeader>
            <CardContent>
              <form className="space-y-3" onSubmit={createCalendar}>
                <div className="space-y-2">
                  <Label htmlFor="calendar-name">Nom</Label>
                  <Input id="calendar-name" name="name" placeholder="Personnel, Famille, Projet..." />
                </div>
                <Button className="w-full" disabled={busy}>
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  Créer
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Importer un calendrier</CardTitle>
              <CardDescription>Collez un lien d’invitation SecureDuo.</CardDescription>
            </CardHeader>
            <CardContent>
              <form className="space-y-3" onSubmit={importInvite}>
                <div className="space-y-2">
                  <Label htmlFor="invite">Lien d’invitation</Label>
                  <Input id="invite" name="invite" placeholder="https://.../invite/...#secret=..." />
                </div>
                <Button className="w-full" variant="outline">
                  <LinkIcon className="h-4 w-4" />
                  Ouvrir l’invitation
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </main>
  );
}
