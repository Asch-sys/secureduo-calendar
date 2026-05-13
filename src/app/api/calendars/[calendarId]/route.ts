import { eq } from "drizzle-orm";

import { db } from "@/db";
import { calendars } from "@/db/schema";
import { assertCsrf } from "@/lib/api/csrf";
import { jsonError, jsonOk } from "@/lib/api/responses";
import { requireUser } from "@/lib/auth/session";
import { getCalendarMembership, isOwner, requireCalendarMember } from "@/lib/server/calendar-access";

export const runtime = "nodejs";

type Params = {
  params: Promise<{ calendarId: string }>;
};

export async function GET(_request: Request, { params }: Params) {
  const { calendarId } = await params;
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const access = await requireCalendarMember(auth.current.user.id, calendarId);
  if (!access.ok) return access.response;

  const [calendar] = await db.select().from(calendars).where(eq(calendars.id, calendarId)).limit(1);
  if (!calendar) return jsonError("Calendrier introuvable.", 404, "not_found");

  return jsonOk({
    calendar: {
      id: calendar.id,
      ownerUserId: calendar.ownerUserId,
      nameCiphertext: calendar.nameCiphertext,
      nameIv: calendar.nameIv,
      algorithmVersion: calendar.algorithmVersion,
      keyVersion: calendar.keyVersion,
      role: access.membership.role,
      wrappedCalendarKey: access.membership.wrappedCalendarKey,
      createdAt: calendar.createdAt.toISOString(),
      updatedAt: calendar.updatedAt.toISOString(),
    },
  });
}

export async function DELETE(request: Request, { params }: Params) {
  const csrf = await assertCsrf(request);
  if (!csrf.ok) return csrf.response;

  const { calendarId } = await params;
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const membership = await getCalendarMembership(auth.current.user.id, calendarId);
  if (!isOwner(membership)) {
    return jsonError("Seul le proprietaire peut supprimer ce calendrier.", 403, "forbidden");
  }

  await db.delete(calendars).where(eq(calendars.id, calendarId));
  return jsonOk({ ok: true });
}
