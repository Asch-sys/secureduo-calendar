import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

import { env } from "@/lib/env";

export function randomToken(byteLength = 32) {
  return randomBytes(byteLength).toString("base64url");
}

export function sha256Hex(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export function hmacHex(value: string, purpose: string) {
  return createHmac("sha256", env.SESSION_SECRET).update(`${purpose}:${value}`).digest("hex");
}

export function hashSessionToken(token: string) {
  return hmacHex(token, "session");
}

export function hashInviteToken(token: string) {
  return sha256Hex(`secureduo-invite-v1:${token}`);
}

export function constantTimeEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}
