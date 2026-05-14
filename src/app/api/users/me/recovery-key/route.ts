import { eq } from "drizzle-orm";

import { db } from "@/db";
import { users } from "@/db/schema";
import { assertCsrf } from "@/lib/api/csrf";
import { jsonOk, parseJson } from "@/lib/api/responses";
import { requireUser } from "@/lib/auth/session";
import { updateRecoveryKeySchema } from "@/lib/validators/users";

export const runtime = "nodejs";

export async function PATCH(request: Request) {
  const csrf = await assertCsrf(request);
  if (!csrf.ok) return csrf.response;

  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const parsed = await parseJson(request, updateRecoveryKeySchema);
  if (!parsed.ok) return parsed.response;

  await db
    .update(users)
    .set({ encryptedPrivateKey: parsed.data.encryptedPrivateKey, updatedAt: new Date() })
    .where(eq(users.id, auth.current.user.id));

  return jsonOk({ ok: true });
}
