import { and, eq, gt } from "drizzle-orm";

import { db } from "@/db";
import { events as eventsTable } from "@/db/schema";
import { jsonError, jsonOk } from "@/lib/api/responses";
import { requireUser } from "@/lib/auth/session";
import { requireCalendarMember } from "@/lib/server/calendar-access";
import { eventsQuerySchema } from "@/lib/validators/events";

export const runtime = "nodejs";

type Params = {
  params: Promise<{ calendarId: string }>;
};

export async function GET(request: Request, { params }: Params) {
  const { calendarId } = await params;
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const access = await requireCalendarMember(auth.current.user.id, calendarId);
  if (!access.ok) return access.response;

  const url = new URL(request.url);
  const query = eventsQuerySchema.safeParse(Object.fromEntries(url.searchParams.entries()));
  if (!query.success) return jsonError("Parametres invalides.", 422, "validation_error");

  const where = query.data.since
    ? and(eq(eventsTable.calendarId, calendarId), gt(eventsTable.updatedAt, new Date(query.data.since)))
    : eq(eventsTable.calendarId, calendarId);

  const rows = await db.select().from(eventsTable).where(where);

  return jsonOk({
    events: rows.map((event) => ({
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
    })),
  });
}
