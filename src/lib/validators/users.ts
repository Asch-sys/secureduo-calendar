import { z } from "zod";

export const updatePublicKeySchema = z
  .object({
    publicKey: z
      .record(z.unknown())
      .refine((value) => value.kty === "RSA" && typeof value.n === "string" && typeof value.e === "string"),
  })
  .strict();
