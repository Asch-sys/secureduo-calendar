import { cookies } from "next/headers";

import { constantTimeEqual, randomToken } from "@/lib/security/tokens";

export const CSRF_COOKIE = "secureduo_csrf";

export async function setCsrfCookie(existing?: string) {
  const token = existing ?? randomToken(24);
  const jar = await cookies();
  jar.set(CSRF_COOKIE, token, {
    httpOnly: false,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return token;
}

export async function assertCsrf(request: Request) {
  if (request.method === "GET" || request.method === "HEAD" || request.method === "OPTIONS") {
    return { ok: true as const };
  }

  const jar = await cookies();
  const cookieToken = jar.get(CSRF_COOKIE)?.value;
  const headerToken = request.headers.get("x-csrf-token");

  if (!cookieToken || !headerToken || !constantTimeEqual(cookieToken, headerToken)) {
    return { ok: false as const, response: Response.json({ error: { code: "csrf", message: "Jeton CSRF invalide." } }, { status: 403 }) };
  }

  return { ok: true as const };
}
