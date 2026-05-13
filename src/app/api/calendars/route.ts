import { eq } from "drizzle-orm";

import { db } from "@/db";
import { calendarMembers, calendars } from "@/db/schema";
import { assertCsrf } from "@/lib/api/csrf";
import { jsonOk, parseJson } from "@/lib/api/responses";
import { requireUser } from "@/lib/auth/session";
import { calendarCreateSchema } from "@/lib/validators/calendars";

export const runtime = "nodejs";

export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const rows = await db
    .select({
      id: calendars.id,
      ownerUserId: calendars.ownerUserId,
      nameCiphertext: calendars.nameCiphertext,
      nameIv: calendars.nameIv,
      algorithmVersion: calendars.algorithmVersion,
      keyVersion: calendars.keyVersion,
      createdAt: calendars.createdAt,
      updatedAt: calendars.updatedAt,
      role: calendarMembers.role,
      wrappedCalendarKey: calendarMembers.wrappedCalendarKey,
      memberKeyVersion: calendarMembers.keyVersion,
      acceptedAt: calendarMembers.acceptedAt,
    })
    .from(calendarMembers)
    .innerJoin(calendars, eq(calendarMembers.calendarId, calendars.id))
    .where(eq(calendarMembers.userId, auth.current.user.id));

  return jsonOk({
    calendars: rows.map((row) => ({
      ...row,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      acceptedAt: row.acceptedAt?.toISOString() ?? null,
    })),
  });
}

export async function POST(request: Request) {
  const csrf = await assertCsrf(request);
  if (!csrf.ok) return csrf.response;

  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const parsed = await parseJson(request, calendarCreateSchema);
  if (!parsed.ok) return parsed.response;

  const [calendar] = await db
    .insert(calendars)
    .values({
      id: parsed.data.id,
      ownerUserId: auth.current.user.id,
      nameCiphertext: parsed.data.nameCiphertext,
      nameIv: parsed.data.nameIv,
      algorithmVersion: parsed.data.algorithmVersion,
      keyVersion: parsed.data.keyVersion,
    })
    .returning();

  await db.insert(calendarMembers).values({
    calendarId: calendar.id,
    userId: auth.current.user.id,
    role: "owner",
    wrappedCalendarKey: parsed.data.wrappedCalendarKey,
    keyVersion: parsed.data.keyVersion,
    acceptedAt: new Date(),
  });

  return jsonOk(
    {
      calendar: {
        id: calendar.id,
        ownerUserId: calendar.ownerUserId,
        nameCiphertext: calendar.nameCiphertext,
        nameIv: calendar.nameIv,
        algorithmVersion: calendar.algorithmVersion,
        keyVersion: calendar.keyVersion,
        role: "owner",
        wrappedCalendarKey: parsed.data.wrappedCalendarKey,
        createdAt: calendar.createdAt.toISOString(),
        updatedAt: calendar.updatedAt.toISOString(),
      },
    },
    { status: 201 }
  );
}
