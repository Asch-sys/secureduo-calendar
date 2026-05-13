const devSessionSecret = "dev-only-secureduo-session-secret-change-before-production-32-bytes";

export const env = {
  DATABASE_URL: process.env.DATABASE_URL ?? "postgresql://placeholder:placeholder@localhost:5432/secureduo",
  SESSION_SECRET:
    process.env.SESSION_SECRET ??
    (process.env.NODE_ENV === "production" ? "" : devSessionSecret),
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
};

export function assertServerEnv() {
  if (process.env.NODE_ENV === "production") {
    if (!process.env.DATABASE_URL) {
      throw new Error("DATABASE_URL is required in production.");
    }
    if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
      throw new Error("SESSION_SECRET must be at least 32 characters in production.");
    }
  }
}
