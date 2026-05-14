import { and, eq, gt } from "drizzle-orm";
import { cookies } from "next/headers";

import { db } from "@/db";
import { sessions, users } from "@/db/schema";
import { setCsrfCookie, CSRF_COOKIE } from "@/lib/api/csrf";
import { hashSessionToken, randomToken } from "@/lib/security/tokens";

export const SESSION_COOKIE = "secureduo_session";
export const SESSION_TTL_MS = 60 * 60 * 1000;

export type PublicUser = {
  id: string;
  email: string;
  publicKey: unknown;
  createdAt: string;
};

export type AuthUser = PublicUser & {
  encryptedPrivateKey: unknown;
};

export function toPublicUser(user: typeof users.$inferSelect): PublicUser {
  return {
    id: user.id,
    email: user.email,
    publicKey: user.publicKey,
    createdAt: user.createdAt.toISOString(),
  };
}

export function toAuthUser(user: typeof users.$inferSelect): AuthUser {
  return {
    ...toPublicUser(user),
    encryptedPrivateKey: user.encryptedPrivateKey ?? null,
  };
}

export async function createSession(userId: string) {
  const token = randomToken(32);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  const sessionHash = hashSessionToken(token);

  await db.insert(sessions).values({
    userId,
    sessionHash,
    expiresAt,
  });

  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });

  const csrfToken = await setCsrfCookie();

  return { token, csrfToken, expiresAt };
}

export async function getCurrentUser() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;

  if (!token) return null;

  const sessionHash = hashSessionToken(token);
  const [row] = await db
    .select({
      sessionId: sessions.id,
      sessionExpiresAt: sessions.expiresAt,
      user: users,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.sessionHash, sessionHash), gt(sessions.expiresAt, new Date())))
    .limit(1);

  if (!row) return null;

  return {
    sessionId: row.sessionId,
    expiresAt: row.sessionExpiresAt,
    user: row.user,
  };
}

export async function requireUser() {
  const current = await getCurrentUser();
  if (!current) {
    return {
      ok: false as const,
      response: Response.json(
        { error: { code: "unauthorized", message: "Connexion requise." } },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      ),
    };
  }

  return { ok: true as const, current };
}

export async function destroyCurrentSession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;

  if (token) {
    await db.delete(sessions).where(eq(sessions.sessionHash, hashSessionToken(token)));
  }

  jar.set(SESSION_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  jar.set(CSRF_COOKIE, "", {
    httpOnly: false,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}
