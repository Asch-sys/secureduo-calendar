import { and, eq } from "drizzle-orm";

import { db } from "@/db";
import { events as eventsTable } from "@/db/schema";
import { assertCsrf } from "@/lib/api/csrf";
import { jsonError, jsonOk, parseJson } from "@/lib/api/responses";
import { requireUser } from "@/lib/auth/session";
import { requireCalendarMember } from "@/lib/server/calendar-access";
import { encryptedEventPayloadSchema } from "@/lib/validators/events";

export const runtime = "nodejs";

type Params = {
  params: Promise<{ calendarId: string; eventId: string }>;
};

export async function PUT(request: Request, { params }: Params) {
  const csrf = await assertCsrf(request);
  if (!csrf.ok) return csrf.response;

  const { calendarId, eventId } = await params;
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const access = await requireCalendarMember(auth.current.user.id, calendarId);
  if (!access.ok) return access.response;

  const parsed = await parseJson(request, encryptedEventPayloadSchema);
  if (!parsed.ok) return parsed.response;

  if (parsed.data.id !== eventId) {
    return jsonError("Identifiant d’événement incohérent.", 400, "event_id_mismatch");
  }

  const [existing] = await db
    .select()
    .from(eventsTable)
    .where(and(eq(eventsTable.calendarId, calendarId), eq(eventsTable.id, eventId)))
    .limit(1);

  if (existing && existing.version >= parsed.data.version) {
    return jsonError("Conflit de version. Rechargez le calendrier.", 409, "version_conflict");
  }

  const values = {
    id: eventId,
    calendarId,
    ciphertext: parsed.data.ciphertext,
    iv: parsed.data.iv,
    algorithmVersion: parsed.data.algorithmVersion,
    aadVersion: parsed.data.aadVersion,
    keyVersion: parsed.data.keyVersion,
    startAt: new Date(parsed.data.startAt),
    endAt: new Date(parsed.data.endAt),
    timezone: parsed.data.timezone,
    allDay: parsed.data.allDay,
    version: parsed.data.version,
    updatedBy: auth.current.user.id,
    updatedAt: new Date(),
    deletedAt: null,
  };

  const [event] = existing
    ? await db.update(eventsTable).set(values).where(eq(eventsTable.id, eventId)).returning()
    : await db.insert(eventsTable).values(values).returning();

  return jsonOk({
    event: {
      id: event.id,
      calendarId: event.calendarId,
      ciphertext: event.ciphertext,
      iv: event.iv,
      algorithmVersion: event.algorithmVersion,
      aadVersion: event.aadVersion,
      keyVersion: event.keyVersion,
      startAt: event.startAt.toISOString(),
      endAt: event.endAt.toISOString(),
      timezone: event.timezone,
      allDay: event.allDay,
      version: event.version,
      updatedBy: event.updatedBy,
      createdAt: event.createdAt.toISOString(),
      updatedAt: event.updatedAt.toISOString(),
      deletedAt: event.deletedAt?.toISOString() ?? null,
    },
  });
}

export async function DELETE(request: Request, { params }: Params) {
  const csrf = await assertCsrf(request);
  if (!csrf.ok) return csrf.response;

  const { calendarId, eventId } = await params;
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const access = await requireCalendarMember(auth.current.user.id, calendarId);
  if (!access.ok) return access.response;

  const [existing] = await db
    .select()
    .from(eventsTable)
    .where(and(eq(eventsTable.calendarId, calendarId), eq(eventsTable.id, eventId)))
    .limit(1);

  if (!existing) return jsonError("Evenement introuvable.", 404, "not_found");

  const [event] = await db
    .update(eventsTable)
    .set({
      deletedAt: new Date(),
      updatedAt: new Date(),
      updatedBy: auth.current.user.id,
      version: existing.version + 1,
    })
    .where(and(eq(eventsTable.calendarId, calendarId), eq(eventsTable.id, eventId)))
    .returning();

  return jsonOk({
    event: {
      id: event.id,
      calendarId: event.calendarId,
      version: event.version,
      deletedAt: event.deletedAt?.toISOString() ?? null,
      updatedAt: event.updatedAt.toISOString(),
    },
  });
}
