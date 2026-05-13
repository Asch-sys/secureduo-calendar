import { describe, expect, it } from "vitest";

import { CryptoService } from "@/lib/crypto/crypto-service";
import { encryptedEventPayloadSchema } from "@/lib/validators/events";
import { hashInviteToken } from "@/lib/security/tokens";
import type { EncryptedEventApiRecord } from "@/lib/types";

type TestUser = {
  id: string;
  publicKey: JsonWebKey;
  privateKey: CryptoKey;
};

class MemoryBackend {
  users = new Map<string, TestUser>();
  members = new Map<string, Set<string>>();
  invites = new Map<string, { calendarId: string; encryptedCalendarKeyForInvite: string; used: boolean }>();
  events = new Map<string, EncryptedEventApiRecord>();
  rawBodies: string[] = [];

  register(user: TestUser) {
    this.users.set(user.id, user);
  }

  createCalendar(ownerId: string, calendarId: string) {
    this.members.set(calendarId, new Set([ownerId]));
  }

  createInvite(calendarId: string, token: string, encryptedCalendarKeyForInvite: string) {
    this.invites.set(hashInviteToken(token), { calendarId, encryptedCalendarKeyForInvite, used: false });
  }

  acceptInvite(userId: string, token: string) {
    const invite = this.invites.get(hashInviteToken(token));
    if (!invite || invite.used) throw new Error("invite invalid");
    const members = this.members.get(invite.calendarId);
    if (!members || members.size >= 2) throw new Error("member limit");
    members.add(userId);
    invite.used = true;
    return invite;
  }

  putEvent(userId: string, calendarId: string, payload: unknown) {
    if (!this.members.get(calendarId)?.has(userId)) throw new Error("forbidden");
    const event = encryptedEventPayloadSchema.parse(payload);
    this.rawBodies.push(JSON.stringify(payload));
    this.events.set(event.id, {
      ...event,
      calendarId,
      updatedBy: userId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      deletedAt: null,
    });
  }

  listEvents(userId: string, calendarId: string) {
    if (!this.members.get(calendarId)?.has(userId)) throw new Error("forbidden");
    return Array.from(this.events.values()).filter((event) => event.calendarId === calendarId);
  }
}

async function makeUser(): Promise<TestUser> {
  const pair = (await CryptoService.generateUserKeyPair()) as CryptoKeyPair;
  return {
    id: crypto.randomUUID(),
    publicKey: await CryptoService.exportPublicKey(pair.publicKey),
    privateKey: pair.privateKey,
  };
}

describe("SecureDuo integration flow", () => {
  it("partage un calendrier chiffre entre A et B et bloque C", async () => {
    const backend = new MemoryBackend();
    const userA = await makeUser();
    const userB = await makeUser();
    const userC = await makeUser();
    backend.register(userA);
    backend.register(userB);
    backend.register(userC);

    const calendarId = crypto.randomUUID();
    const calendarKeyA = await CryptoService.generateCalendarKey();
    await CryptoService.wrapCalendarKeyForPublicKey(userA.publicKey, calendarKeyA);
    backend.createCalendar(userA.id, calendarId);

    const token = CryptoService.generateInviteSecret();
    const secret = CryptoService.generateInviteSecret();
    const encryptedCalendarKeyForInvite = await CryptoService.wrapCalendarKeyForInvite(calendarKeyA, secret, token);
    backend.createInvite(calendarId, token, encryptedCalendarKeyForInvite);

    const invite = backend.acceptInvite(userB.id, token);
    const calendarKeyB = await CryptoService.unwrapCalendarKeyFromInvite(invite.encryptedCalendarKeyForInvite, secret, token);
    await CryptoService.wrapCalendarKeyForPublicKey(userB.publicKey, calendarKeyB);

    const eventId = crypto.randomUUID();
    const encrypted = await CryptoService.encryptEvent(
      { title: "Diner secret", description: "Ne pas exposer", location: "Maison" },
      calendarKeyA,
      { eventId, calendarId, version: 1 }
    );

    backend.putEvent(userA.id, calendarId, {
      id: eventId,
      ...encrypted,
      startAt: new Date().toISOString(),
      endAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      timezone: "Europe/Paris",
      allDay: false,
      version: 1,
    });

    expect(backend.rawBodies.join(" ")).not.toContain("Diner secret");
    expect(backend.rawBodies.join(" ")).not.toContain("Maison");

    const [seenByB] = backend.listEvents(userB.id, calendarId);
    const decryptedByB = await CryptoService.decryptEvent(seenByB, calendarKeyB, {
      eventId,
      calendarId,
      version: 1,
    });
    expect(decryptedByB.title).toBe("Diner secret");

    const updated = await CryptoService.encryptEvent(
      { title: "Diner deplace", description: "Mis a jour par B" },
      calendarKeyB,
      { eventId, calendarId, version: 2 }
    );
    backend.putEvent(userB.id, calendarId, {
      id: eventId,
      ...updated,
      startAt: new Date().toISOString(),
      endAt: new Date(Date.now() + 90 * 60 * 1000).toISOString(),
      timezone: "Europe/Paris",
      allDay: false,
      version: 2,
    });

    const [seenByA] = backend.listEvents(userA.id, calendarId);
    const decryptedByA = await CryptoService.decryptEvent(seenByA, calendarKeyA, {
      eventId,
      calendarId,
      version: 2,
    });
    expect(decryptedByA.title).toBe("Diner deplace");

    expect(() => backend.listEvents(userC.id, calendarId)).toThrow("forbidden");
  });
});
