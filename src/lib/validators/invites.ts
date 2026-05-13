import { z } from "zod";

const encryptedBlob = z.string().min(16).max(24_000);

export const inviteCreateSchema = z
  .object({
    token: z.string().min(32).max(200),
    encryptedCalendarKeyForInvite: encryptedBlob,
    expiresInHours: z.number().int().min(1).max(168).default(72),
  })
  .strict();

export const inviteAcceptSchema = z
  .object({
    wrappedCalendarKey: encryptedBlob,
  })
  .strict();

export const inviteTokenParamsSchema = z.object({
  token: z.string().min(32).max(200),
});
