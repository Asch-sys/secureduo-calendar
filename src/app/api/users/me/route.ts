import { jsonOk } from "@/lib/api/responses";
import { requireUser, toPublicUser } from "@/lib/auth/session";

export const runtime = "nodejs";

export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  return jsonOk({ user: toPublicUser(auth.current.user) });
}
