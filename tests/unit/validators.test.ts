import { describe, expect, it } from "vitest";

import { encryptedEventPayloadSchema } from "@/lib/validators/events";
import { inviteCreateSchema } from "@/lib/validators/invites";

const baseEventPayload = {
  id: crypto.randomUUID(),
  ciphertext: "a".repeat(32),
  iv: "b".repeat(16),
  algorithmVersion: "AES-GCM-256-v1",
  aadVersion: 1,
  keyVersion: 1,
  startAt: new Date().toISOString(),
  endAt: new Date(Date.now() + 60_000).toISOString(),
  timezone: "Europe/Paris",
  allDay: false,
  version: 1,
};

describe("Zod validators", () => {
  it("rejette les champs evenement en clair", () => {
    const result = encryptedEventPayloadSchema.safeParse({
      ...baseEventPayload,
      title: "Ne doit jamais arriver au serveur",
    });

    expect(result.success).toBe(false);
  });

  it("valide un payload evenement chiffre", () => {
    expect(encryptedEventPayloadSchema.safeParse(baseEventPayload).success).toBe(true);
  });

  it("valide une creation d'invitation avec token client", () => {
    const result = inviteCreateSchema.safeParse({
      token: "x".repeat(48),
      encryptedCalendarKeyForInvite: "y".repeat(48),
      expiresInHours: 72,
    });

    expect(result.success).toBe(true);
  });
});
