import { and, count, eq, isNull } from "drizzle-orm";

import { db } from "@/db";
import { calendarInvites, calendarMembers } from "@/db/schema";
import { assertCsrf } from "@/lib/api/csrf";
import { jsonError, jsonOk, parseJson } from "@/lib/api/responses";
import { requireUser } from "@/lib/auth/session";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { hashInviteToken } from "@/lib/security/tokens";
import { requireCalendarMember } from "@/lib/server/calendar-access";
import { inviteCreateSchema } from "@/lib/validators/invites";

export const runtime = "nodejs";

type Params = {
  params: Promise<{ calendarId: string }>;
};

export async function POST(request: Request, { params }: Params) {
  const csrf = await assertCsrf(request);
  if (!csrf.ok) return csrf.response;

  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const ip = getClientIp(request);
  const limited = checkRateLimit({
    key: `invite:${ip}:${auth.current.user.id}`,
    limit: 12,
    windowMs: 60 * 60 * 1000,
    lockMs: 60 * 60 * 1000,
  });
  if (!limited.ok) return jsonError("Trop d'invitations creees. Reessayez plus tard.", 429, "rate_limited");

  const { calendarId } = await params;
  const access = await requireCalendarMember(auth.current.user.id, calendarId);
  if (!access.ok) return access.response;

  const parsed = await parseJson(request, inviteCreateSchema);
  if (!parsed.ok) return parsed.response;

  const [{ value: memberCount }] = await db
    .select({ value: count() })
    .from(calendarMembers)
    .where(eq(calendarMembers.calendarId, calendarId));

  if (memberCount >= 2) {
    return jsonError("MVP limité à 2 personnes par calendrier.", 409, "member_limit");
  }

  await db
    .update(calendarInvites)
    .set({ revokedAt: new Date() })
    .where(and(eq(calendarInvites.calendarId, calendarId), isNull(calendarInvites.usedAt), isNull(calendarInvites.revokedAt)));

  const token = parsed.data.token;
  const expiresInHours = parsed.data.expiresInHours ?? 72;
  const expiresAt = new Date(Date.now() + expiresInHours * 60 * 60 * 1000);
  const [invite] = await db
    .insert(calendarInvites)
    .values({
      calendarId,
      tokenHash: hashInviteToken(token),
      role: "editor",
      encryptedCalendarKeyForInvite: parsed.data.encryptedCalendarKeyForInvite,
      expiresAt,
      createdBy: auth.current.user.id,
    })
    .returning();

  return jsonOk(
    {
      invite: {
        id: invite.id,
        token,
        expiresAt: invite.expiresAt.toISOString(),
        warning: "Toute personne ayant le lien complet peut rejoindre avant expiration.",
      },
    },
    { status: 201 }
  );
}
