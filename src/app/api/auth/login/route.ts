import { eq } from "drizzle-orm";

import { db } from "@/db";
import { users } from "@/db/schema";
import { jsonError, jsonOk, parseJson } from "@/lib/api/responses";
import { verifyPassword } from "@/lib/auth/password";
import { createSession, toPublicUser } from "@/lib/auth/session";
import { assertServerEnv } from "@/lib/env";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { loginSchema } from "@/lib/validators/auth";

export const runtime = "nodejs";

export async function POST(request: Request) {
  assertServerEnv();
  const parsed = await parseJson(request, loginSchema);
  if (!parsed.ok) return parsed.response;

  const ip = getClientIp(request);
  const limited = checkRateLimit({
    key: `login:${ip}:${parsed.data.email}`,
    limit: 6,
    windowMs: 15 * 60 * 1000,
    lockMs: 30 * 60 * 1000,
  });

  if (!limited.ok) {
    return jsonError("Compte temporairement verrouille. Reessayez plus tard.", 429, "rate_limited");
  }

  const [user] = await db.select().from(users).where(eq(users.email, parsed.data.email)).limit(1);

  if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
    return jsonError("Email ou mot de passe incorrect.", 401, "invalid_credentials");
  }

  const session = await createSession(user.id, parsed.data.remember);

  return jsonOk({ user: toPublicUser(user), csrfToken: session.csrfToken });
}
