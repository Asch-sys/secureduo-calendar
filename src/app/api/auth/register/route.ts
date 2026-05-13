import { eq } from "drizzle-orm";

import { db } from "@/db";
import { users } from "@/db/schema";
import { jsonError, jsonOk, parseJson } from "@/lib/api/responses";
import { createSession, toPublicUser } from "@/lib/auth/session";
import { hashPassword } from "@/lib/auth/password";
import { assertServerEnv } from "@/lib/env";
import { getClientIp, checkRateLimit } from "@/lib/security/rate-limit";
import { registerSchema } from "@/lib/validators/auth";

export const runtime = "nodejs";

export async function POST(request: Request) {
  assertServerEnv();
  const ip = getClientIp(request);
  const limited = checkRateLimit({
    key: `register:${ip}`,
    limit: 8,
    windowMs: 15 * 60 * 1000,
    lockMs: 30 * 60 * 1000,
  });

  if (!limited.ok) {
    return jsonError("Trop de tentatives. Reessayez plus tard.", 429, "rate_limited");
  }

  const parsed = await parseJson(request, registerSchema);
  if (!parsed.ok) return parsed.response;

  const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, parsed.data.email)).limit(1);
  if (existing.length > 0) {
    return jsonError("Un compte existe deja pour cet email.", 409, "email_exists");
  }

  const [user] = await db
    .insert(users)
    .values({
      email: parsed.data.email,
      passwordHash: await hashPassword(parsed.data.password),
      publicKey: parsed.data.publicKey,
    })
    .returning();

  const session = await createSession(user.id, true);

  return jsonOk({ user: toPublicUser(user), csrfToken: session.csrfToken }, { status: 201 });
}
