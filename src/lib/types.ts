export type CalendarApiRecord = {
  id: string;
  ownerUserId: string;
  nameCiphertext: string | null;
  nameIv: string | null;
  algorithmVersion: string;
  keyVersion: number;
  role: "owner" | "editor" | string;
  wrappedCalendarKey: string | null;
  createdAt: string;
  updatedAt: string;
};

export type EncryptedEventApiRecord = {
  id: string;
  calendarId: string;
  ciphertext: string;
  iv: string;
  algorithmVersion: "AES-GCM-256-v1";
  aadVersion: 1;
  keyVersion: number;
  startAt: string;
  endAt: string;
  timezone: string;
  allDay: boolean;
  version: number;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

export type DecryptedEvent = EncryptedEventApiRecord & {
  title: string;
  description?: string;
  location?: string;
  notes?: string;
  decryptError?: boolean;
};
