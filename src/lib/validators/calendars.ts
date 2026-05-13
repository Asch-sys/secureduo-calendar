import { z } from "zod";

const encryptedBlob = z.string().min(16).max(24_000);
const iv = z.string().min(12).max(80);

export const calendarCreateSchema = z
  .object({
    id: z.string().uuid(),
    nameCiphertext: encryptedBlob,
    nameIv: iv,
    algorithmVersion: z.literal("AES-GCM-256-v1"),
    keyVersion: z.number().int().min(1).max(100).default(1),
    wrappedCalendarKey: encryptedBlob,
  })
  .strict();

export const calendarIdParamsSchema = z.object({
  calendarId: z.string().uuid(),
});
