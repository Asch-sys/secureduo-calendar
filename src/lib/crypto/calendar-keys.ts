import { CryptoService } from "@/lib/crypto/crypto-service";
import { keyring } from "@/lib/crypto/keyring";
import type { CalendarApiRecord } from "@/lib/types";

export async function unlockCalendarKey(calendar: Pick<CalendarApiRecord, "id" | "wrappedCalendarKey">) {
  const cached = keyring.getCalendarKey(calendar.id);
  if (cached) return cached;

  const privateKey = keyring.getPrivateKey();
  if (!privateKey || !calendar.wrappedCalendarKey) {
    throw new Error("Appareil non deverrouille.");
  }

  const calendarKey = await CryptoService.unwrapCalendarKeyWithPrivateKey(privateKey, calendar.wrappedCalendarKey);
  keyring.setCalendarKey(calendar.id, calendarKey);
  return calendarKey;
}

export async function decryptCalendarLabel(calendar: CalendarApiRecord) {
  try {
    if (!calendar.nameCiphertext || !calendar.nameIv) return "Agenda partage";
    const key = await unlockCalendarKey(calendar);
    return CryptoService.decryptCalendarName(
      {
        ciphertext: calendar.nameCiphertext,
        iv: calendar.nameIv,
        keyVersion: calendar.keyVersion,
      },
      key,
      { calendarId: calendar.id, keyVersion: calendar.keyVersion }
    );
  } catch {
    return "Agenda protege";
  }
}
