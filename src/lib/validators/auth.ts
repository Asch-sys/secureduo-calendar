import { z } from "zod";

const publicJwkSchema = z
  .record(z.unknown())
  .refine((value) => value.kty === "RSA" && typeof value.n === "string" && typeof value.e === "string", {
    message: "publicKey must be an RSA JWK.",
  });

export const registerSchema = z
  .object({
    email: z.string().email().max(320).transform((value) => value.toLowerCase()),
    password: z.string().min(10).max(256),
    publicKey: publicJwkSchema,
  })
  .strict();

export const loginSchema = z
  .object({
    email: z.string().email().max(320).transform((value) => value.toLowerCase()),
    password: z.string().min(1).max(256),
    remember: z.boolean().optional().default(true),
  })
  .strict();
