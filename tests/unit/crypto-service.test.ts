import { describe, expect, it } from "vitest";

import { base64UrlToBytes, bytesToBase64Url, CryptoService } from "@/lib/crypto/crypto-service";

describe("CryptoService AES-GCM", () => {
  it("chiffre et dechiffre un evenement", async () => {
    const key = await CryptoService.generateCalendarKey();
    const context = { eventId: crypto.randomUUID(), calendarId: crypto.randomUUID(), version: 1 };
    const encrypted = await CryptoService.encryptEvent({ title: "Diner", location: "Maison" }, key, context);

    const decrypted = await CryptoService.decryptEvent(encrypted, key, context);

    expect(decrypted.title).toBe("Diner");
    expect(decrypted.location).toBe("Maison");
  });

  it("echoue si le ciphertext est modifie", async () => {
    const key = await CryptoService.generateCalendarKey();
    const context = { eventId: crypto.randomUUID(), calendarId: crypto.randomUUID(), version: 1 };
    const encrypted = await CryptoService.encryptEvent({ title: "Secret" }, key, context);
    const bytes = base64UrlToBytes(encrypted.ciphertext);
    bytes[bytes.length - 1] ^= 1;

    await expect(
      CryptoService.decryptEvent({ ...encrypted, ciphertext: bytesToBase64Url(bytes) }, key, context)
    ).rejects.toThrow();
  });

  it("echoue si l'AAD est modifie", async () => {
    const key = await CryptoService.generateCalendarKey();
    const context = { eventId: crypto.randomUUID(), calendarId: crypto.randomUUID(), version: 1 };
    const encrypted = await CryptoService.encryptEvent({ title: "Secret" }, key, context);

    await expect(
      CryptoService.decryptEvent(encrypted, key, { ...context, version: 2 })
    ).rejects.toThrow();
  });

  it("produit deux ciphertexts differents pour le meme evenement", async () => {
    const key = await CryptoService.generateCalendarKey();
    const context = { eventId: crypto.randomUUID(), calendarId: crypto.randomUUID(), version: 1 };
    const first = await CryptoService.encryptEvent({ title: "Rendez-vous" }, key, context);
    const second = await CryptoService.encryptEvent({ title: "Rendez-vous" }, key, context);

    expect(first.iv).not.toBe(second.iv);
    expect(first.ciphertext).not.toBe(second.ciphertext);
  });

  it("echoue avec une mauvaise cle", async () => {
    const key = await CryptoService.generateCalendarKey();
    const wrongKey = await CryptoService.generateCalendarKey();
    const context = { eventId: crypto.randomUUID(), calendarId: crypto.randomUUID(), version: 1 };
    const encrypted = await CryptoService.encryptEvent({ title: "Secret" }, key, context);

    await expect(CryptoService.decryptEvent(encrypted, wrongKey, context)).rejects.toThrow();
  });
});
