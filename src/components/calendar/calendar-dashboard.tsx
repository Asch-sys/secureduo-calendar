"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CalendarDays, CalendarPlus, Check, ChevronLeft, ChevronRight, CircleAlert, Clock, PanelLeftClose, PanelLeftOpen, Plus, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LinkTabs } from "@/components/ui/tabs";
import { apiFetch } from "@/lib/api/client";
import { isDeviceKeyUnavailable } from "@/lib/auth/client-session";
import { CryptoService } from "@/lib/crypto/crypto-service";
import { decryptCalendarLabel, unlockCalendarKey } from "@/lib/crypto/calendar-keys";
import { cacheEncryptedEvents, loadCachedEncryptedEvents, saveLastSync } from "@/lib/storage/indexed-db";
import { flushOutbox } from "@/lib/storage/sync";
import type { CalendarApiRecord, DecryptedEvent, EncryptedEventApiRecord } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useOnlineStatus } from "@/hooks/use-online-status";

type Mode = "day" | "week" | "list" | "month";

type CalendarWithLabel = CalendarApiRecord & { label: string };

type CalendarResponse = { calendars: CalendarApiRecord[] };
type EventsResponse = { events: EncryptedEventApiRecord[] };
type VisibleEvent = DecryptedEvent & { calendarLabel?: string };

const SCOPE_PANEL_COLLAPSED_KEY = "secureduo.calendarScopePanelCollapsed";

let calendarListCache: CalendarWithLabel[] | null = null;
let scopePanelCollapsedCache = false;

export function CalendarDashboard({ mode }: { mode: Mode }) {
  const online = useOnlineStatus();
  const searchParams = useSearchParams();
  const scopedCalendarIds = useMemo(() => normalizeCalendarIds(searchParams.getAll("calendarId")), [searchParams]);
  const activeDate = useMemo(() => dateFromParam(searchParams.get("date")), [searchParams]);
  const activeMonth = useMemo(() => monthFromParam(searchParams.get("month")), [searchParams]);
  const [calendars, setCalendars] = useState<CalendarWithLabel[]>(() => calendarListCache ?? []);
  const [events, setEvents] = useState<DecryptedEvent[]>([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [scopePanelCollapsed, setScopePanelCollapsedState] = useState(scopePanelCollapsedCache);

  const setScopePanelCollapsed = useCallback((collapsed: boolean) => {
    scopePanelCollapsedCache = collapsed;
    setScopePanelCollapsedState(collapsed);
    window.sessionStorage.setItem(SCOPE_PANEL_COLLAPSED_KEY, collapsed ? "1" : "0");
  }, []);

  const selectedCalendars = useMemo(
    () => calendars.filter((calendar) => scopedCalendarIds.includes(calendar.id)),
    [calendars, scopedCalendarIds]
  );
  const scopeLabel =
    scopedCalendarIds.length === 0
      ? "Tous les calendriers"
      : selectedCalendars.length === 1
        ? selectedCalendars[0].label
        : `${selectedCalendars.length || scopedCalendarIds.length} calendriers`;
  const load = useCallback(async () => {
    setBusy(true);
    setError("");

    try {
      await flushOutbox().catch(() => undefined);
      const calendarResponse = await apiFetch<CalendarResponse>("/api/calendars");
      const labeled = await Promise.all(
        calendarResponse.calendars.map(async (calendar) => ({
          ...calendar,
          label: await decryptCalendarLabel(calendar),
        }))
      );
      calendarListCache = labeled;
      setCalendars(labeled);

      const scopedCalendars = scopedCalendarIds.length > 0
        ? labeled.filter((calendar) => scopedCalendarIds.includes(calendar.id))
        : labeled;

      if (scopedCalendars.length === 0) {
        setEvents([]);
        return;
      }

      const decryptedByCalendar = await Promise.all(
        scopedCalendars.map(async (calendar) => {
          let encryptedEvents: EncryptedEventApiRecord[] = [];
          try {
            const eventResponse = await apiFetch<EventsResponse>(`/api/calendars/${calendar.id}/events`);
            encryptedEvents = eventResponse.events;
            await cacheEncryptedEvents(calendar.id, encryptedEvents);
            await saveLastSync(calendar.id, new Date().toISOString());
          } catch {
            encryptedEvents = (await loadCachedEncryptedEvents(calendar.id)) as EncryptedEventApiRecord[];
          }

          const calendarKey = await unlockCalendarKey(calendar);
          return Promise.all(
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
                  return { ...event, ...fields, calendarLabel: calendar.label };
                } catch {
                  return { ...event, title: "Impossible de déchiffrer cet événement.", decryptError: true, calendarLabel: calendar.label };
                }
              })
          );
        })
      );

      setEvents(decryptedByCalendar.flat().sort((a, b) => a.startAt.localeCompare(b.startAt)));
    } catch (cause) {
      if (isDeviceKeyUnavailable(cause)) {
        setError("Reconnecte-toi pour recharger les clés de cet appareil.");
        return;
      }
      setError(cause instanceof Error ? cause.message : "Chargement impossible.");
    } finally {
      setBusy(false);
    }
  }, [scopedCalendarIds, setBusy, setCalendars, setError, setEvents]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const stored = window.sessionStorage.getItem(SCOPE_PANEL_COLLAPSED_KEY);
    if (stored === "1") {
      scopePanelCollapsedCache = true;
      setScopePanelCollapsedState(true);
    }
  }, []);

  useEffect(() => {
    if (online) {
      flushOutbox().then(() => load()).catch(() => undefined);
    }
  }, [online, load]);

  const visibleEvents = useMemo(() => {
    if (mode !== "day") return events;
    const activeDay = dateParam(activeDate);
    return events.filter((event) => event.startAt.slice(0, 10) === activeDay);
  }, [activeDate, events, mode]);
  const monthLabel = useMemo(
    () => new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric" }).format(activeMonth),
    [activeMonth]
  );
  const weekStart = useMemo(() => startOfWeek(activeDate), [activeDate]);
  const weekEnd = useMemo(() => addDays(weekStart, 6), [weekStart]);
  const dayLabel = useMemo(
    () => new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "2-digit", month: "long", year: "numeric" }).format(activeDate),
    [activeDate]
  );
  const weekLabel = useMemo(() => formatWeekTitle(weekStart, weekEnd), [weekEnd, weekStart]);
  const viewTitle = mode === "day" ? dayLabel : mode === "week" ? weekLabel : mode === "month" ? monthLabel : "Planning";
  const previousDate = addDays(activeDate, mode === "week" ? -7 : -1);
  const nextDate = addDays(activeDate, mode === "week" ? 7 : 1);
  const previousMonth = addMonths(activeMonth, -1);
  const nextMonth = addMonths(activeMonth, 1);

  if (!busy && calendars.length === 0) {
    return (
      <main className="mx-auto w-full max-w-2xl px-4 pb-28 pt-8">
        <Card>
          <CardHeader>
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-md bg-secondary text-secondary-foreground">
              <CalendarPlus className="h-6 w-6" />
            </div>
            <CardTitle>Créer mon calendrier partagé</CardTitle>
            <CardDescription>MVP limité à 2 personnes par calendrier.</CardDescription>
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
    <main
      className={cn(
        "w-full px-4 lg:px-6",
        mode === "month" || mode === "day" || mode === "week"
          ? "h-[calc(100dvh-8rem-1px)] overflow-hidden py-3 md:h-[calc(100dvh-8.5rem-1px)] xl:h-[calc(100dvh-4rem-1px)]"
          : "min-h-[calc(100svh-4rem)] pb-24 py-3 md:pb-28 xl:pb-8"
      )}
    >
      <div
        className={cn(
          "grid h-full min-h-0 w-full gap-3",
          scopePanelCollapsed ? "xl:grid-cols-[4rem_minmax(0,1fr)]" : "xl:grid-cols-[16rem_minmax(0,1fr)]"
        )}
      >
        <CalendarScopePanel
          calendars={calendars}
          mode={mode}
          scopedCalendarIds={scopedCalendarIds}
          activeDate={activeDate}
          activeMonth={activeMonth}
          collapsed={scopePanelCollapsed}
          onCollapsedChange={setScopePanelCollapsed}
        />

        <section className="flex min-h-0 min-w-0 flex-col gap-3">
          <div className="shrink-0 rounded-lg border border-border bg-card px-3 py-2">
            <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
              <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
                {(mode === "month" || mode === "day" || mode === "week") && (
                  <div className="flex h-9 shrink-0 items-center rounded-md border border-border bg-background p-1">
                    <Button asChild variant="ghost" size="sm" className="h-7 w-7 p-0" aria-label="Période précédente">
                      <Link href={mode === "month" ? calendarPath("month", scopedCalendarIds, null, previousMonth) : calendarPath(mode, scopedCalendarIds, previousDate)}>
                        <ChevronLeft className="h-4 w-4" />
                      </Link>
                    </Button>
                    <Button asChild variant="ghost" size="sm" className="h-7 w-7 p-0" aria-label="Période suivante">
                      <Link href={mode === "month" ? calendarPath("month", scopedCalendarIds, null, nextMonth) : calendarPath(mode, scopedCalendarIds, nextDate)}>
                        <ChevronRight className="h-4 w-4" />
                      </Link>
                    </Button>
                  </div>
                )}
                <h1 className="truncate text-xl font-semibold capitalize tracking-normal md:text-2xl">{viewTitle}</h1>
                <span className="max-w-full truncate text-sm font-semibold leading-6 text-primary">{scopeLabel}</span>
                <span className="text-sm font-medium leading-6 text-muted-foreground">
                  {online ? "Synchronisé" : "Hors ligne"}
                </span>
              </div>
              <div className="grid min-w-0 gap-2 sm:grid-cols-[minmax(24rem,30rem)_2.75rem_minmax(0,7rem)] lg:justify-end">
                <div className="min-w-0">
                  <LinkTabs
                    tabs={[
                      { href: calendarPath("day", scopedCalendarIds, activeDate), label: "Jour", active: mode === "day" },
                      { href: calendarPath("week", scopedCalendarIds, activeDate), label: "Semaine", active: mode === "week" },
                      { href: calendarPath("month", scopedCalendarIds, null, activeMonth), label: "Mois", active: mode === "month" },
                      { href: calendarPath("list", scopedCalendarIds), label: "Planning", active: mode === "list" },
                    ]}
                  />
                </div>
                <Button variant="outline" className="h-10 w-11 p-0" onClick={load} aria-label="Actualiser">
                  <RefreshCw className="h-4 w-4" />
                </Button>
                <Button asChild className="h-10">
                  <Link href={scopedCalendarIds.length === 1 ? `/event/new?calendarId=${scopedCalendarIds[0]}` : "/event/new"}>
                    <Plus className="h-4 w-4" />
                    Ajouter
                  </Link>
                </Button>
              </div>
            </div>

            <div className="mt-2 grid gap-2 xl:hidden">
              <CalendarScopeSelect calendars={calendars} mode={mode} scopedCalendarIds={scopedCalendarIds} activeDate={activeDate} activeMonth={activeMonth} />
            </div>
          </div>

          {error && (
            <div className="shrink-0 flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
              <CircleAlert className="h-4 w-4" />
              {error}
            </div>
          )}

          <div className={cn("min-h-0", mode === "month" || mode === "day" || mode === "week" ? "flex-1" : "")}>
            {mode === "month" && <MonthView events={events} activeMonth={activeMonth} />}
            {mode === "week" && <TimeGridView events={events} startDate={weekStart} days={7} />}
            {mode === "day" && <TimeGridView events={visibleEvents} startDate={activeDate} days={1} />}
            {mode === "list" && <EventList events={visibleEvents} busy={busy} />}
          </div>
        </section>
      </div>
    </main>
  );
}

function calendarPath(mode: Mode, calendarIds?: string | string[] | null, date?: Date | null, month?: Date | null) {
  const base = mode === "day" ? "/calendar/day" : mode === "week" ? "/calendar/week" : mode === "month" ? "/calendar/month" : "/calendar";
  return `${base}${buildCalendarQuery({
    calendarIds: normalizeCalendarIds(calendarIds),
    date: mode === "day" || mode === "week" ? dateParam(date ?? new Date()) : null,
    month: mode === "month" ? monthParam(month ?? new Date()) : null,
  })}`;
}

function buildCalendarQuery({ calendarIds, date, month }: { calendarIds?: string[] | null; date?: string | null; month?: string | null }) {
  const params = new URLSearchParams();
  for (const calendarId of calendarIds ?? []) {
    params.append("calendarId", calendarId);
  }
  if (date) params.set("date", date);
  if (month) params.set("month", month);
  const query = params.toString();
  return query ? `?${query}` : "";
}

function normalizeCalendarIds(value?: string | string[] | null) {
  const ids = Array.isArray(value) ? value : value ? [value] : [];
  return Array.from(new Set(ids.filter(Boolean)));
}

function dateFromParam(value: string | null) {
  if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(year, month - 1, day);
    if (date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day) return date;
  }

  const today = new Date();
  return new Date(today.getFullYear(), today.getMonth(), today.getDate());
}

function dateParam(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function monthFromParam(value: string | null) {
  if (value && /^\d{4}-\d{2}$/.test(value)) {
    const [year, month] = value.split("-").map(Number);
    if (month >= 1 && month <= 12) return new Date(year, month - 1, 1);
  }

  const today = new Date();
  return new Date(today.getFullYear(), today.getMonth(), 1);
}

function monthParam(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function addMonths(date: Date, count: number) {
  return new Date(date.getFullYear(), date.getMonth() + count, 1);
}

function addDays(date: Date, count: number) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + count);
}

function startOfWeek(date: Date) {
  const start = new Date(date);
  const dayOffset = (start.getDay() + 6) % 7;
  start.setDate(start.getDate() - dayOffset);
  return new Date(start.getFullYear(), start.getMonth(), start.getDate());
}

function formatWeekTitle(start: Date, end: Date) {
  const sameMonth = start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear();
  if (sameMonth) {
    return `${new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric" }).format(start)} · ${start.getDate()}-${end.getDate()}`;
  }
  return `${new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "short" }).format(start)} - ${new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "short", year: "numeric" }).format(end)}`;
}

function CalendarScopeSelect({
  calendars,
  mode,
  scopedCalendarIds,
  activeDate,
  activeMonth,
}: {
  calendars: CalendarWithLabel[];
  mode: Mode;
  scopedCalendarIds: string[];
  activeDate: Date;
  activeMonth: Date;
}) {
  function onChange(value: string) {
    window.location.href = calendarPath(mode, value || null, activeDate, activeMonth);
  }

  const value = scopedCalendarIds.length === 0 ? "" : scopedCalendarIds.length === 1 ? scopedCalendarIds[0] : "__multiple";

  return (
    <label className="xl:hidden">
      <span className="sr-only">Calendrier affiché</span>
      <select
        className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm font-semibold outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-ring/35"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {scopedCalendarIds.length > 1 && <option value="__multiple" disabled>{scopedCalendarIds.length} calendriers</option>}
        <option value="">Tous les calendriers</option>
        {calendars.map((calendar) => (
          <option key={calendar.id} value={calendar.id}>
            {calendar.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function CalendarScopePanel({
  calendars,
  mode,
  scopedCalendarIds,
  activeDate,
  activeMonth,
  collapsed,
  onCollapsedChange,
}: {
  calendars: CalendarWithLabel[];
  mode: Mode;
  scopedCalendarIds: string[];
  activeDate: Date;
  activeMonth: Date;
  collapsed: boolean;
  onCollapsedChange: (collapsed: boolean) => void;
}) {
  if (collapsed) {
    return (
      <aside className="hidden min-h-0 xl:block">
        <Card className="flex h-full flex-col items-center gap-3 p-2 shadow-none">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-10 w-10"
            aria-label="Afficher le panneau calendriers"
            onClick={() => onCollapsedChange(false)}
          >
            <PanelLeftOpen className="h-4 w-4" />
          </Button>
          <CalendarDays className="h-5 w-5 text-primary" aria-hidden="true" />
        </Card>
      </aside>
    );
  }

  return (
    <aside className="hidden min-h-0 xl:block">
      <Card className="h-full overflow-hidden shadow-none">
        <CardHeader className="p-4 pb-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <CardTitle className="flex items-center gap-2 text-base">
                <CalendarDays className="h-4 w-4 text-primary" />
                Calendriers
              </CardTitle>
              <CardDescription>Planning rapide et filtres visibles.</CardDescription>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 shrink-0"
              aria-label="Replier le panneau calendriers"
              onClick={() => onCollapsedChange(true)}
            >
              <PanelLeftClose className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="grid gap-4 p-4 pt-0">
          <MiniDatePicker mode={mode} scopedCalendarIds={scopedCalendarIds} activeDate={activeDate} activeMonth={activeMonth} />

          <div className="grid gap-2">
            <p className="text-xs font-semibold uppercase tracking-normal text-muted-foreground">Calendriers affichés</p>
            <CalendarScopeToggle href={calendarPath(mode, null, activeDate, activeMonth)} active={scopedCalendarIds.length === 0} label="Tous les calendriers" />
            {calendars.map((calendar) => {
              const selected = scopedCalendarIds.includes(calendar.id);
              const nextSelection = selected
                ? scopedCalendarIds.filter((calendarId) => calendarId !== calendar.id)
                : [...scopedCalendarIds, calendar.id];

              return (
                <CalendarScopeCheck
                  key={calendar.id}
                  href={calendarPath(mode, nextSelection, activeDate, activeMonth)}
                  checked={selected}
                  label={calendar.label}
                />
              );
            })}
          </div>
        </CardContent>
      </Card>
    </aside>
  );
}

function MiniDatePicker({
  mode,
  scopedCalendarIds,
  activeDate,
  activeMonth,
}: {
  mode: Mode;
  scopedCalendarIds: string[];
  activeDate: Date;
  activeMonth: Date;
}) {
  const baseMonthKey = mode === "month" ? monthParam(activeMonth) : monthParam(activeDate);
  const [displayMonth, setDisplayMonth] = useState(() => monthFromParam(baseMonthKey));

  useEffect(() => {
    setDisplayMonth(monthFromParam(baseMonthKey));
  }, [baseMonthKey]);

  const monthStart = new Date(displayMonth.getFullYear(), displayMonth.getMonth(), 1);
  const leadingDays = (monthStart.getDay() + 6) % 7;
  const gridStart = new Date(monthStart);
  gridStart.setDate(monthStart.getDate() - leadingDays);
  const activeKey = dateParam(activeDate);
  const activeWeekStart = startOfWeek(activeDate).getTime();
  const activeWeekEnd = addDays(startOfWeek(activeDate), 6).getTime();
  const todayKey = dateParam(new Date());
  const targetMode = mode === "list" ? "day" : mode;
  const monthLabel = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric" }).format(displayMonth);

  return (
    <section className="rounded-md border border-border bg-background p-2">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="truncate text-sm font-semibold capitalize">{monthLabel}</p>
        <div className="flex items-center rounded-md border border-border bg-card p-0.5">
          <Button type="button" variant="ghost" size="sm" className="h-7 w-7 p-0" aria-label="Mois précédent" onClick={() => setDisplayMonth((month) => addMonths(month, -1))}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button type="button" variant="ghost" size="sm" className="h-7 w-7 p-0" aria-label="Mois suivant" onClick={() => setDisplayMonth((month) => addMonths(month, 1))}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center">
        {["L", "M", "M", "J", "V", "S", "D"].map((day, index) => (
          <span key={`${day}-${index}`} className="py-1 text-[0.64rem] font-semibold uppercase text-muted-foreground">
            {day}
          </span>
        ))}
        {Array.from({ length: 42 }, (_, index) => {
          const day = addDays(gridStart, index);
          const key = dateParam(day);
          const inMonth = day.getMonth() === displayMonth.getMonth();
          const selected = key === activeKey;
          const inSelectedWeek = mode === "week" && day.getTime() >= activeWeekStart && day.getTime() <= activeWeekEnd;
          const isToday = key === todayKey;

          return (
            <Link
              key={key}
              href={calendarPath(targetMode, scopedCalendarIds, day, day)}
              className={cn(
                "flex h-7 items-center justify-center rounded-md text-xs font-semibold transition-colors",
                !inMonth && "text-muted-foreground/45",
                inMonth && "text-foreground hover:bg-secondary",
                inSelectedWeek && "bg-primary/15 text-primary",
                isToday && "border border-primary/60",
                selected && "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground"
              )}
            >
              {day.getDate()}
            </Link>
          );
        })}
      </div>
    </section>
  );
}

function CalendarScopeToggle({ href, active, label }: { href: string; active: boolean; label: string }) {
  return (
    <Link
      href={href}
      className={cn(
        "flex h-9 items-center rounded-md border px-3 text-sm font-semibold transition-colors",
        active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-foreground hover:border-primary/45"
      )}
    >
      <span className="truncate">{label}</span>
    </Link>
  );
}

function CalendarScopeCheck({ href, checked, label }: { href: string; checked: boolean; label: string }) {
  return (
    <Link
      href={href}
      aria-pressed={checked}
      className={cn(
        "flex h-9 min-w-0 items-center gap-2 rounded-md border px-3 text-sm font-semibold transition-colors",
        checked ? "border-primary/70 bg-primary/10 text-foreground" : "border-border bg-background text-foreground hover:border-primary/45"
      )}
    >
      <span
        className={cn(
          "flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors",
          checked ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"
        )}
        aria-hidden="true"
      >
        {checked && <Check className="h-3 w-3" />}
      </span>
      <span className="truncate">{label}</span>
    </Link>
  );
}

function EventList({ events, busy }: { events: VisibleEvent[]; busy: boolean }) {
  if (busy) {
    return (
      <div className="rounded-lg border border-border bg-card p-5 text-sm text-muted-foreground">
        Chargement...
      </div>
    );
  }

  if (events.length === 0) {
    return (
      <div className="rounded-lg border border-border bg-card p-5 text-sm text-muted-foreground">
        Aucun événement.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {groupEventsByDate(events).map(([day, dayEvents]) => (
        <section key={day} className="overflow-hidden rounded-lg border border-border bg-card">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <h2 className="text-sm font-semibold capitalize text-foreground">{formatDateHeading(day)}</h2>
            <span className="text-xs text-muted-foreground">{dayEvents.length} événement{dayEvents.length > 1 ? "s" : ""}</span>
          </div>
          <div className="divide-y divide-border">
            {dayEvents.map((event) => (
              <Link
                key={event.id}
                href={`/event/${event.id}/edit?calendarId=${event.calendarId}`}
                className="grid gap-3 px-4 py-3 transition-colors hover:bg-secondary/55 sm:grid-cols-[8.5rem_minmax(0,1fr)] sm:items-start"
              >
                <div className="flex items-center gap-2 text-sm text-muted-foreground sm:block">
                  <Clock className="h-4 w-4 text-primary sm:hidden" />
                  <span>{formatEventTime(event)}</span>
                </div>
                <div className="min-w-0">
                  <div className="flex items-start justify-between gap-3">
                    <p className="truncate text-base font-semibold">{event.title}</p>
                    {event.decryptError && <CircleAlert className="h-5 w-5 shrink-0 text-amber-600" />}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    {event.calendarLabel && <span className="font-semibold text-primary">{event.calendarLabel}</span>}
                    {event.location && <span className="truncate">{event.location}</span>}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

const GRID_START_HOUR = 7;
const GRID_END_HOUR = 24;
const HOUR_COUNT = GRID_END_HOUR - GRID_START_HOUR;

function TimeGridView({ events, startDate, days }: { events: VisibleEvent[]; startDate: Date; days: 1 | 7 }) {
  const dayDates = Array.from({ length: days }, (_, index) => addDays(startDate, index));
  const now = new Date();
  const todayKey = dateParam(now);
  const currentMinute = now.getHours() * 60 + now.getMinutes();
  const showNowLine = currentMinute >= GRID_START_HOUR * 60 && currentMinute <= GRID_END_HOUR * 60;

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-lg border border-border bg-card">
      <div
        className="grid shrink-0 border-b border-border bg-secondary/30"
        style={{ gridTemplateColumns: `3.75rem repeat(${days}, minmax(0, 1fr))` }}
      >
        <div className="border-r border-border px-2 py-2 text-[0.68rem] font-semibold text-muted-foreground">GMT+02</div>
        {dayDates.map((day) => {
          const key = dateParam(day);
          const dayEvents = events.filter((event) => event.startAt.slice(0, 10) === key);
          const allDayEvents = dayEvents.filter((event) => event.allDay);
          const isToday = key === todayKey;

          return (
            <div key={key} className="min-w-0 border-r border-border px-2 py-2">
              <div className="flex items-center gap-2">
                <span className="text-[0.68rem] font-semibold uppercase text-muted-foreground">
                  {new Intl.DateTimeFormat("fr-FR", { weekday: "short" }).format(day)}
                </span>
                <span
                  className={cn(
                    "flex h-7 w-7 items-center justify-center rounded-full text-sm font-semibold",
                    isToday ? "bg-primary text-primary-foreground" : "text-foreground"
                  )}
                >
                  {day.getDate()}
                </span>
              </div>
              <div className="mt-1 space-y-1">
                {allDayEvents.slice(0, 2).map((event) => (
                  <Link
                    key={event.id}
                    href={`/event/${event.id}/edit?calendarId=${event.calendarId}`}
                    className="block truncate rounded-sm bg-accent px-2 py-0.5 text-[0.68rem] font-semibold leading-5 text-accent-foreground hover:bg-primary hover:text-primary-foreground"
                    title={event.title}
                  >
                    {event.title}
                  </Link>
                ))}
                {allDayEvents.length > 2 && <p className="text-[0.68rem] text-muted-foreground">+{allDayEvents.length - 2}</p>}
              </div>
            </div>
          );
        })}
      </div>

      <div
        className="grid min-h-0 flex-1"
        style={{ gridTemplateColumns: `3.75rem repeat(${days}, minmax(0, 1fr))` }}
      >
        <div className="grid border-r border-border bg-card" style={{ gridTemplateRows: `repeat(${HOUR_COUNT}, minmax(0, 1fr))` }}>
          {Array.from({ length: HOUR_COUNT }, (_, index) => GRID_START_HOUR + index).map((hour) => (
            <div key={hour} className="border-b border-border/75 pr-2 pt-1 text-right text-[0.68rem] text-muted-foreground">
              {formatHour(hour)}
            </div>
          ))}
        </div>

        {dayDates.map((day) => {
          const key = dateParam(day);
          const dayEvents = layoutTimedEvents(events.filter((event) => event.startAt.slice(0, 10) === key && !event.allDay));
          const isToday = key === todayKey;

          return (
            <div key={key} className="relative min-w-0 border-r border-border">
              <div className="absolute inset-0 grid" style={{ gridTemplateRows: `repeat(${HOUR_COUNT}, minmax(0, 1fr))` }}>
                {Array.from({ length: HOUR_COUNT }, (_, index) => (
                  <div key={index} className="border-b border-border/75" />
                ))}
              </div>

              {isToday && showNowLine && (
                <div
                  className="pointer-events-none absolute left-0 right-0 z-20 h-px bg-destructive"
                  style={{ top: `${((currentMinute - GRID_START_HOUR * 60) / (HOUR_COUNT * 60)) * 100}%` }}
                >
                  <span className="absolute -left-1 -top-1.5 h-3 w-3 rounded-full bg-destructive" />
                </div>
              )}

              {dayEvents.map(({ event, column, columns }) => {
                const position = timeGridPosition(event);
                if (!position) return null;

                return (
                  <Link
                    key={event.id}
                    href={`/event/${event.id}/edit?calendarId=${event.calendarId}`}
                    className="absolute z-10 overflow-hidden rounded-sm border border-primary/35 bg-accent px-2 py-1 text-[0.68rem] font-semibold leading-4 text-accent-foreground shadow-sm transition-colors hover:z-20 hover:bg-primary hover:text-primary-foreground sm:text-xs"
                    style={{
                      top: `${position.top}%`,
                      height: `${position.height}%`,
                      left: `calc(${(column / columns) * 100}% + 0.25rem)`,
                      width: `calc(${(1 / columns) * 100}% - 0.5rem)`,
                    }}
                    title={`${event.title} · ${formatEventTime(event)}`}
                  >
                    <span className="block truncate">{event.title}</span>
                    <span className="block truncate text-[0.62rem] font-medium opacity-80">{formatEventTime(event)}</span>
                  </Link>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function MonthView({ events, activeMonth }: { events: VisibleEvent[]; activeMonth: Date }) {
  const first = new Date(activeMonth.getFullYear(), activeMonth.getMonth(), 1);
  const last = new Date(activeMonth.getFullYear(), activeMonth.getMonth() + 1, 0);
  const leadingEmptyDays = (first.getDay() + 6) % 7;
  const cellCount = Math.ceil((leadingEmptyDays + last.getDate()) / 7) * 7;
  const rowCount = cellCount / 7;
  const weekDays = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
  const gridStart = new Date(first);
  gridStart.setDate(first.getDate() - leadingEmptyDays);

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-lg border border-border bg-card">
      <div className="grid h-8 shrink-0 grid-cols-7 border-b border-border bg-secondary/35">
        {weekDays.map((day) => (
          <div key={day} className="flex items-center justify-center px-1 text-center text-[0.68rem] font-semibold uppercase text-muted-foreground sm:text-xs">
            {day}
          </div>
        ))}
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-7" style={{ gridTemplateRows: `repeat(${rowCount}, minmax(0, 1fr))` }}>
        {Array.from({ length: cellCount }, (_, index) => {
          const day = new Date(gridStart);
          day.setDate(gridStart.getDate() + index);
          const iso = day.toISOString().slice(0, 10);
          const inMonth = day.getMonth() === activeMonth.getMonth();
          const dayNumber = day.getDate();
          const dayEvents = events.filter((event) => event.startAt.slice(0, 10) === iso);
          const isToday = iso === new Date().toISOString().slice(0, 10);

          return (
            <div
              key={iso}
              className={cn(
                "min-h-0 overflow-hidden border-b border-r border-border/70 p-1.5 sm:p-2",
                !inMonth && "bg-background/35 text-muted-foreground"
              )}
            >
              <div
                className={cn(
                  "mb-1 flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold",
                  isToday ? "bg-primary text-primary-foreground" : inMonth ? "text-foreground" : "text-muted-foreground"
                )}
              >
                {dayNumber}
              </div>
              <div className="space-y-1">
                {dayEvents.slice(0, 3).map((event) => (
                  <Link
                    key={event.id}
                    href={`/event/${event.id}/edit?calendarId=${event.calendarId}`}
                    className="block truncate rounded-sm bg-accent px-1.5 py-0.5 text-[0.66rem] font-medium leading-5 text-accent-foreground hover:bg-primary hover:text-primary-foreground sm:text-xs"
                    title={event.title}
                  >
                    {event.title}
                  </Link>
                ))}
                {dayEvents.length > 3 && <p className="text-[0.68rem] text-muted-foreground">+{dayEvents.length - 3}</p>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function groupEventsByDate(events: VisibleEvent[]) {
  const groups = new Map<string, VisibleEvent[]>();
  for (const event of events) {
    const day = event.startAt.slice(0, 10);
    groups.set(day, [...(groups.get(day) ?? []), event]);
  }
  return Array.from(groups.entries()).sort(([a], [b]) => a.localeCompare(b));
}

function formatDateHeading(day: string) {
  return new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "2-digit", month: "long" }).format(new Date(`${day}T12:00:00`));
}

function formatEventTime(event: VisibleEvent) {
  if (event.allDay) return "Toute la journée";
  const formatter = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" });
  return `${formatter.format(new Date(event.startAt))} - ${formatter.format(new Date(event.endAt))}`;
}

function formatHour(hour: number) {
  return `${hour}:00`;
}

function timeGridPosition(event: VisibleEvent) {
  const start = new Date(event.startAt);
  const end = new Date(event.endAt);
  const startMinute = start.getHours() * 60 + start.getMinutes();
  const endMinute = end.getHours() * 60 + end.getMinutes();
  const gridStart = GRID_START_HOUR * 60;
  const gridEnd = GRID_END_HOUR * 60;

  if (endMinute <= gridStart || startMinute >= gridEnd) return null;

  const clampedStart = Math.max(startMinute, gridStart);
  const clampedEnd = Math.min(Math.max(endMinute, clampedStart + 15), gridEnd);
  const total = gridEnd - gridStart;

  return {
    top: ((clampedStart - gridStart) / total) * 100,
    height: Math.max(((clampedEnd - clampedStart) / total) * 100, 4),
  };
}

function layoutTimedEvents(events: VisibleEvent[]) {
  const sorted = events
    .map((event) => ({
      event,
      start: new Date(event.startAt).getTime(),
      end: new Date(event.endAt).getTime(),
      column: 0,
      columns: 1,
    }))
    .sort((a, b) => a.start - b.start || a.end - b.end);

  const clusters: typeof sorted[] = [];
  let currentCluster: typeof sorted = [];
  let currentClusterEnd = 0;

  for (const item of sorted) {
    if (currentCluster.length === 0 || item.start < currentClusterEnd) {
      currentCluster.push(item);
      currentClusterEnd = Math.max(currentClusterEnd, item.end);
    } else {
      clusters.push(currentCluster);
      currentCluster = [item];
      currentClusterEnd = item.end;
    }
  }
  if (currentCluster.length > 0) clusters.push(currentCluster);

  for (const cluster of clusters) {
    const columnEnds: number[] = [];

    for (const item of cluster) {
      let column = columnEnds.findIndex((end) => end <= item.start);
      if (column === -1) {
        column = columnEnds.length;
        columnEnds.push(item.end);
      } else {
        columnEnds[column] = item.end;
      }
      item.column = column;
    }

    for (const item of cluster) {
      item.columns = Math.max(columnEnds.length, 1);
    }
  }

  return sorted;
}
