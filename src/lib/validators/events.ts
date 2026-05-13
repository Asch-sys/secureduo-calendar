import { z } from "zod";

const encryptedBlob = z.string().min(16).max(64_000);
const iv = z.string().min(12).max(80);

export const encryptedEventPayloadSchema = z
  .object({
    id: z.string().uuid(),
    ciphertext: encryptedBlob,
    iv,
    algorithmVersion: z.literal("AES-GCM-256-v1"),
    aadVersion: z.literal(1),
    keyVersion: z.number().int().min(1).max(100),
    startAt: z.string().datetime({ offset: true }),
    endAt: z.string().datetime({ offset: true }),
    timezone: z.string().min(1).max(80),
    allDay: z.boolean().default(false),
    version: z.number().int().min(1).max(1_000_000),
  })
  .strict()
  .refine((value) => new Date(value.endAt).getTime() >= new Date(value.startAt).getTime(), {
    message: "endAt must be after startAt.",
    path: ["endAt"],
  });

export const eventRouteParamsSchema = z.object({
  calendarId: z.string().uuid(),
  eventId: z.string().uuid(),
});

export const eventsQuerySchema = z.object({
  since: z.string().datetime({ offset: true }).optional(),
});
