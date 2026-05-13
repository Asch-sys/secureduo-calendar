type Bucket = {
  count: number;
  resetAt: number;
  lockedUntil?: number;
};

const buckets = new Map<string, Bucket>();

export type RateLimitOptions = {
  key: string;
  limit: number;
  windowMs: number;
  lockMs?: number;
};

export function checkRateLimit({ key, limit, windowMs, lockMs = windowMs }: RateLimitOptions) {
  const now = Date.now();
  const bucket = buckets.get(key);

  if (bucket?.lockedUntil && bucket.lockedUntil > now) {
    return {
      ok: false,
      retryAfterSeconds: Math.ceil((bucket.lockedUntil - now) / 1000),
    };
  }

  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, retryAfterSeconds: 0 };
  }

  bucket.count += 1;

  if (bucket.count > limit) {
    bucket.lockedUntil = now + lockMs;
    return {
      ok: false,
      retryAfterSeconds: Math.ceil(lockMs / 1000),
    };
  }

  return {
    ok: true,
    retryAfterSeconds: Math.ceil((bucket.resetAt - now) / 1000),
  };
}

export function getClientIp(request: Request) {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "local"
  );
}
