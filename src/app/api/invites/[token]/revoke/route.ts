import { eq } from "drizzle-orm";

import { db } from "@/db";
import { calendarInvites } from "@/db/schema";
import { assertCsrf } from "@/lib/api/csrf";
import { jsonError, jsonOk } from "@/lib/api/responses";
import { requireUser } from "@/lib/auth/session";
import { hashInviteToken } from "@/lib/security/tokens";
import { getCalendarMembership, isOwner } from "@/lib/server/calendar-access";

export const runtime = "nodejs";

type Params = {
  params: Promise<{ token: string }>;
};

export async function POST(request: Request, { params }: Params) {
  const csrf = await assertCsrf(request);
  if (!csrf.ok) return csrf.response;

  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const { token } = await params;
  const [invite] = await db
    .select()
    .from(calendarInvites)
    .where(eq(calendarInvites.tokenHash, hashInviteToken(token)))
    .limit(1);

  if (!invite) return jsonError("Invitation introuvable.", 404, "not_found");

  const membership = await getCalendarMembership(auth.current.user.id, invite.calendarId);
  if (!isOwner(membership) && invite.createdBy !== auth.current.user.id) {
    return jsonError("Action non autorisee.", 403, "forbidden");
  }

  await db.update(calendarInvites).set({ revokedAt: new Date() }).where(eq(calendarInvites.id, invite.id));

  return jsonOk({ ok: true });
}
