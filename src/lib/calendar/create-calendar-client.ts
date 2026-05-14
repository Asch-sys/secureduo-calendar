"use client";

import { apiFetch } from "@/lib/api/client";
import { CryptoService } from "@/lib/crypto/crypto-service";
import { keyring } from "@/lib/crypto/keyring";

type CalendarCreateResponse = {
  calendar: {
    id: string;
    wrappedCalendarKey: string;
    keyVersion: number;
  };
};

export async function createEncryptedCalendar(name: string, publicKey: JsonWebKey) {
  const id = crypto.randomUUID();
  const calendarKey = await CryptoService.generateCalendarKey();
  const encryptedName = await CryptoService.encryptCalendarName(name, calendarKey, { calendarId: id, keyVersion: 1 });
  const wrappedCalendarKey = await CryptoService.wrapCalendarKeyForPublicKey(publicKey, calendarKey);

  const response = await apiFetch<CalendarCreateResponse>("/api/calendars", {
    method: "POST",
    body: JSON.stringify({
      id,
      nameCiphertext: encryptedName.ciphertext,
      nameIv: encryptedName.iv,
      algorithmVersion: encryptedName.algorithmVersion,
      keyVersion: encryptedName.keyVersion,
      wrappedCalendarKey,
    }),
  });

  keyring.setCalendarKey(response.calendar.id, calendarKey);
  return response.calendar;
}
