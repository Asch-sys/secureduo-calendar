import { assertCsrf } from "@/lib/api/csrf";
import { jsonOk } from "@/lib/api/responses";
import { destroyCurrentSession } from "@/lib/auth/session";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const csrf = await assertCsrf(request);
  if (!csrf.ok) return csrf.response;

  await destroyCurrentSession();
  return jsonOk({ ok: true });
}
