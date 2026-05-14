import { z } from "zod";

import { encryptedPrivateKeySchema } from "@/lib/validators/auth";

export const updatePublicKeySchema = z
  .object({
    publicKey: z
      .record(z.unknown())
      .refine((value) => value.kty === "RSA" && typeof value.n === "string" && typeof value.e === "string"),
  })
  .strict();

export const updateRecoveryKeySchema = z
  .object({
    encryptedPrivateKey: encryptedPrivateKeySchema,
  })
  .strict();
