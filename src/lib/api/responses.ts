import { ZodError, type ZodSchema } from "zod";

export function jsonOk<T>(data: T, init?: ResponseInit) {
  return Response.json(data, {
    status: init?.status ?? 200,
    headers: {
      "Cache-Control": "no-store",
      ...(init?.headers ?? {}),
    },
  });
}

export function jsonError(message: string, status = 400, code = "bad_request") {
  return Response.json(
    { error: { code, message } },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}

export async function parseJson<T>(request: Request, schema: ZodSchema<T>) {
  try {
    const data = await request.json();
    return { ok: true as const, data: schema.parse(data) };
  } catch (error) {
    if (error instanceof ZodError) {
      return {
        ok: false as const,
        response: jsonError("Requete invalide.", 422, "validation_error"),
      };
    }
    return {
      ok: false as const,
      response: jsonError("JSON invalide.", 400, "invalid_json"),
    };
  }
}
