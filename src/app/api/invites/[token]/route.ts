import { eq } from "drizzle-orm";

import { db } from "@/db";
import { calendarInvites } from "@/db/schema";
import { jsonError, jsonOk } from "@/lib/api/responses";
import { hashInviteToken } from "@/lib/security/tokens";

export const runtime = "nodejs";

type Params = {
  params: Promise<{ token: string }>;
};

export async function GET(_request: Request, { params }: Params) {
  const { token } = await params;
  const [invite] = await db
    .select()
    .from(calendarInvites)
    .where(eq(calendarInvites.tokenHash, hashInviteToken(token)))
    .limit(1);

  if (!invite || invite.revokedAt || invite.usedAt || invite.expiresAt.getTime() < Date.now()) {
    return jsonError("Invitation invalide ou expiree.", 404, "invite_invalid");
  }

  return jsonOk({
    invite: {
      calendarId: invite.calendarId,
      role: invite.role,
      encryptedCalendarKeyForInvite: invite.encryptedCalendarKeyForInvite,
      expiresAt: invite.expiresAt.toISOString(),
    },
  });
}
