import { z } from "zod";

const publicJwkSchema = z
  .record(z.unknown())
  .refine((value) => value.kty === "RSA" && typeof value.n === "string" && typeof value.e === "string", {
    message: "publicKey must be an RSA JWK.",
  });

export const encryptedPrivateKeySchema = z
  .object({
    version: z.literal(1),
    algorithm: z.literal("AES-GCM-256-v1"),
    kdf: z.literal("PBKDF2-SHA256"),
    iterations: z.number().int().min(100_000).max(2_000_000),
    salt: z.string().min(16).max(4096),
    iv: z.string().min(8).max(4096),
    ciphertext: z.string().min(16).max(20000),
  })
  .strict();

export const registerSchema = z
  .object({
    email: z.string().email().max(320).transform((value) => value.toLowerCase()),
    password: z.string().min(10).max(256),
    publicKey: publicJwkSchema,
    encryptedPrivateKey: encryptedPrivateKeySchema,
  })
  .strict();

export const loginSchema = z
  .object({
    email: z.string().email().max(320).transform((value) => value.toLowerCase()),
    password: z.string().min(1).max(256),
  })
  .strict();
