import { and, eq } from "drizzle-orm";

import { db } from "@/db";
import { calendarMembers, calendars } from "@/db/schema";

export async function getCalendarMembership(userId: string, calendarId: string) {
  const [membership] = await db
    .select({
      calendarId: calendarMembers.calendarId,
      userId: calendarMembers.userId,
      role: calendarMembers.role,
      wrappedCalendarKey: calendarMembers.wrappedCalendarKey,
      keyVersion: calendarMembers.keyVersion,
      acceptedAt: calendarMembers.acceptedAt,
      ownerUserId: calendars.ownerUserId,
    })
    .from(calendarMembers)
    .innerJoin(calendars, eq(calendarMembers.calendarId, calendars.id))
    .where(and(eq(calendarMembers.calendarId, calendarId), eq(calendarMembers.userId, userId)))
    .limit(1);

  return membership ?? null;
}

export async function requireCalendarMember(userId: string, calendarId: string) {
  const membership = await getCalendarMembership(userId, calendarId);
  if (!membership) {
    return {
      ok: false as const,
      response: Response.json(
        { error: { code: "forbidden", message: "Calendrier inaccessible." } },
        { status: 403, headers: { "Cache-Control": "no-store" } }
      ),
    };
  }

  return { ok: true as const, membership };
}

export function isOwner(membership: Awaited<ReturnType<typeof getCalendarMembership>>) {
  return Boolean(membership && membership.ownerUserId === membership.userId && membership.role === "owner");
}
