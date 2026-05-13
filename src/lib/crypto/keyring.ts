const calendarKeys = new Map<string, CryptoKey>();
let privateKey: CryptoKey | null = null;

export const keyring = {
  setPrivateKey(key: CryptoKey) {
    privateKey = key;
  },
  getPrivateKey() {
    return privateKey;
  },
  clear() {
    privateKey = null;
    calendarKeys.clear();
  },
  setCalendarKey(calendarId: string, key: CryptoKey) {
    calendarKeys.set(calendarId, key);
  },
  getCalendarKey(calendarId: string) {
    return calendarKeys.get(calendarId) ?? null;
  },
};
