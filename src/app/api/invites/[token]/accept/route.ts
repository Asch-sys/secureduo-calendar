import { and, count, eq } from "drizzle-orm";

import { db } from "@/db";
import { calendarInvites, calendarMembers } from "@/db/schema";
import { assertCsrf } from "@/lib/api/csrf";
import { jsonError, jsonOk, parseJson } from "@/lib/api/responses";
import { requireUser } from "@/lib/auth/session";
import { hashInviteToken } from "@/lib/security/tokens";
import { inviteAcceptSchema } from "@/lib/validators/invites";

export const runtime = "nodejs";

type Params = {
  params: Promise<{ token: string }>;
};

export async function POST(request: Request, { params }: Params) {
  const csrf = await assertCsrf(request);
  if (!csrf.ok) return csrf.response;

  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const parsed = await parseJson(request, inviteAcceptSchema);
  if (!parsed.ok) return parsed.response;

  const { token } = await params;
  const [invite] = await db
    .select()
    .from(calendarInvites)
    .where(eq(calendarInvites.tokenHash, hashInviteToken(token)))
    .limit(1);

  if (!invite || invite.revokedAt || invite.usedAt || invite.expiresAt.getTime() < Date.now()) {
    return jsonError("Invitation invalide ou expiree.", 404, "invite_invalid");
  }

  const [{ value: memberCount }] = await db
    .select({ value: count() })
    .from(calendarMembers)
    .where(eq(calendarMembers.calendarId, invite.calendarId));

  if (memberCount >= 2) {
    return jsonError("MVP limité à 2 personnes par calendrier.", 409, "member_limit");
  }

  const existingMember = await db
    .select({ userId: calendarMembers.userId })
    .from(calendarMembers)
    .where(and(eq(calendarMembers.calendarId, invite.calendarId), eq(calendarMembers.userId, auth.current.user.id)))
    .limit(1);

  if (existingMember.length > 0) {
    return jsonError("Vous êtes déjà membre de ce calendrier.", 409, "already_member");
  }

  await db.insert(calendarMembers).values({
    calendarId: invite.calendarId,
    userId: auth.current.user.id,
    role: invite.role,
    wrappedCalendarKey: parsed.data.wrappedCalendarKey,
    keyVersion: 1,
    acceptedAt: new Date(),
  });

  await db.update(calendarInvites).set({ usedAt: new Date() }).where(eq(calendarInvites.id, invite.id));

  return jsonOk({ calendarId: invite.calendarId });
}
