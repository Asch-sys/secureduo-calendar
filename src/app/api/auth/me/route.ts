import { setCsrfCookie } from "@/lib/api/csrf";
import { jsonOk } from "@/lib/api/responses";
import { getCurrentUser, toPublicUser } from "@/lib/auth/session";

export const runtime = "nodejs";

export async function GET() {
  const current = await getCurrentUser();
  const csrfToken = await setCsrfCookie();

  return jsonOk({
    user: current ? toPublicUser(current.user) : null,
    expiresAt: current ? current.expiresAt.toISOString() : null,
    csrfToken,
  });
}
