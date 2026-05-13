export type SensitiveEventFields = {
  title: string;
  description?: string;
  location?: string;
  notes?: string;
  recurrenceRule?: string;
};

export type EncryptedPayload = {
  ciphertext: string;
  iv: string;
  algorithmVersion: "AES-GCM-256-v1";
  aadVersion: 1;
  keyVersion: number;
};

export type EventAadContext = {
  eventId: string;
  calendarId: string;
  version: number;
};

export type CalendarNameAadContext = {
  calendarId: string;
  keyVersion: number;
};

export type EncryptedPrivateKeyRecord = {
  version: 1;
  algorithm: "AES-GCM-256-v1";
  kdf: "PBKDF2-SHA256";
  iterations: number;
  salt: string;
  iv: string;
  ciphertext: string;
};

type InviteWrappedKey = {
  version: 1;
  algorithm: "AES-GCM-256-v1";
  kdf: "PBKDF2-SHA256";
  iterations: number;
  iv: string;
  ciphertext: string;
};

type PublicWrappedKey = {
  version: 1;
  algorithm: "RSA-OAEP-256";
  ciphertext: string;
};

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const AES_ALGORITHM = "AES-GCM-256-v1";
const PBKDF2_ITERATIONS = 210_000;

function subtle() {
  if (!globalThis.crypto?.subtle) {
    throw new Error("Web Crypto API indisponible.");
  }
  return globalThis.crypto.subtle;
}

function randomBytes(length: number) {
  const bytes = new Uint8Array(length);
  globalThis.crypto.getRandomValues(bytes);
  return bytes;
}

function asArrayBuffer(bytes: Uint8Array) {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

export function bytesToBase64Url(bytes: Uint8Array) {
  if (typeof btoa === "function") {
    let binary = "";
    const chunkSize = 0x8000;
    for (let offset = 0; offset < bytes.length; offset += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
    }
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  }

  return Buffer.from(bytes).toString("base64url");
}

export function base64UrlToBytes(value: string) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
  if (typeof atob === "function") {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }
    return bytes;
  }

  return new Uint8Array(Buffer.from(value, "base64url"));
}

function encodeJson(value: unknown) {
  return encoder.encode(JSON.stringify(value));
}

function decodeJson<T>(bytes: ArrayBuffer) {
  return JSON.parse(decoder.decode(bytes)) as T;
}

function eventAad({ eventId, calendarId, version }: EventAadContext) {
  return encoder.encode(`event:${eventId}:calendar:${calendarId}:version:${version}:aad-v1`);
}

function calendarNameAad({ calendarId, keyVersion }: CalendarNameAadContext) {
  return encoder.encode(`calendar:${calendarId}:name:key-version:${keyVersion}:aad-v1`);
}

async function importAesKey(raw: Uint8Array) {
  return subtle().importKey("raw", asArrayBuffer(raw), { name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
}

async function exportAesKey(key: CryptoKey) {
  return new Uint8Array(await subtle().exportKey("raw", key));
}

async function aesEncrypt(key: CryptoKey, data: Uint8Array, aad: Uint8Array) {
  const iv = randomBytes(12);
  const encrypted = await subtle().encrypt(
    { name: "AES-GCM", iv: asArrayBuffer(iv), additionalData: asArrayBuffer(aad) },
    key,
    asArrayBuffer(data)
  );
  return {
    ciphertext: bytesToBase64Url(new Uint8Array(encrypted)),
    iv: bytesToBase64Url(iv),
  };
}

async function aesDecrypt<T>(key: CryptoKey, ciphertext: string, iv: string, aad: Uint8Array) {
  const decrypted = await subtle().decrypt(
    {
      name: "AES-GCM",
      iv: asArrayBuffer(base64UrlToBytes(iv)),
      additionalData: asArrayBuffer(aad),
    },
    key,
    asArrayBuffer(base64UrlToBytes(ciphertext))
  );
  return decodeJson<T>(decrypted);
}

async function derivePbkdf2Key(secret: string, salt: Uint8Array, iterations = PBKDF2_ITERATIONS) {
  const baseKey = await subtle().importKey("raw", asArrayBuffer(encoder.encode(secret)), "PBKDF2", false, ["deriveKey"]);
  return subtle().deriveKey(
    {
      name: "PBKDF2",
      salt: asArrayBuffer(salt),
      iterations,
      hash: "SHA-256",
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

async function importPublicKey(publicJwk: JsonWebKey) {
  return subtle().importKey(
    "jwk",
    publicJwk,
    { name: "RSA-OAEP", hash: "SHA-256" },
    true,
    ["encrypt"]
  );
}

async function importPrivateKey(privateJwk: JsonWebKey) {
  return subtle().importKey(
    "jwk",
    privateJwk,
    { name: "RSA-OAEP", hash: "SHA-256" },
    true,
    ["decrypt"]
  );
}

export const CryptoService = {
  async generateCalendarKey() {
    return subtle().generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
  },

  async exportCalendarKey(key: CryptoKey) {
    return bytesToBase64Url(await exportAesKey(key));
  },

  async importCalendarKey(rawBase64Url: string) {
    return importAesKey(base64UrlToBytes(rawBase64Url));
  },

  generateInviteSecret() {
    return bytesToBase64Url(randomBytes(32));
  },

  async encryptEvent(fields: SensitiveEventFields, key: CryptoKey, context: EventAadContext, keyVersion = 1): Promise<EncryptedPayload> {
    const encrypted = await aesEncrypt(key, encodeJson(fields), eventAad(context));
    return {
      ...encrypted,
      algorithmVersion: AES_ALGORITHM,
      aadVersion: 1,
      keyVersion,
    };
  },

  async decryptEvent(payload: EncryptedPayload, key: CryptoKey, context: EventAadContext) {
    return aesDecrypt<SensitiveEventFields>(key, payload.ciphertext, payload.iv, eventAad(context));
  },

  async encryptCalendarName(name: string, key: CryptoKey, context: CalendarNameAadContext): Promise<EncryptedPayload> {
    const encrypted = await aesEncrypt(key, encodeJson({ name }), calendarNameAad(context));
    return {
      ...encrypted,
      algorithmVersion: AES_ALGORITHM,
      aadVersion: 1,
      keyVersion: context.keyVersion,
    };
  },

  async decryptCalendarName(payload: Pick<EncryptedPayload, "ciphertext" | "iv" | "keyVersion">, key: CryptoKey, context: CalendarNameAadContext) {
    const result = await aesDecrypt<{ name: string }>(key, payload.ciphertext, payload.iv, calendarNameAad(context));
    return result.name;
  },

  async generateUserKeyPair() {
    return subtle().generateKey(
      {
        name: "RSA-OAEP",
        modulusLength: 2048,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: "SHA-256",
      },
      true,
      ["encrypt", "decrypt"]
    );
  },

  async exportPublicKey(publicKey: CryptoKey) {
    return subtle().exportKey("jwk", publicKey);
  },

  async encryptPrivateKey(privateKey: CryptoKey, password: string): Promise<EncryptedPrivateKeyRecord> {
    const privateJwk = await subtle().exportKey("jwk", privateKey);
    const salt = randomBytes(16);
    const key = await derivePbkdf2Key(password, salt);
    const encrypted = await aesEncrypt(key, encodeJson(privateJwk), encoder.encode("secureduo:private-key:v1"));
    return {
      version: 1,
      algorithm: AES_ALGORITHM,
      kdf: "PBKDF2-SHA256",
      iterations: PBKDF2_ITERATIONS,
      salt: bytesToBase64Url(salt),
      iv: encrypted.iv,
      ciphertext: encrypted.ciphertext,
    };
  },

  async decryptPrivateKey(record: EncryptedPrivateKeyRecord, password: string) {
    const key = await derivePbkdf2Key(password, base64UrlToBytes(record.salt), record.iterations);
    const privateJwk = await aesDecrypt<JsonWebKey>(
      key,
      record.ciphertext,
      record.iv,
      encoder.encode("secureduo:private-key:v1")
    );
    return importPrivateKey(privateJwk);
  },

  async wrapCalendarKeyForPublicKey(publicJwk: JsonWebKey, calendarKey: CryptoKey) {
    const publicKey = await importPublicKey(publicJwk);
    const raw = await exportAesKey(calendarKey);
    const encrypted = await subtle().encrypt({ name: "RSA-OAEP" }, publicKey, asArrayBuffer(raw));
    const wrapped: PublicWrappedKey = {
      version: 1,
      algorithm: "RSA-OAEP-256",
      ciphertext: bytesToBase64Url(new Uint8Array(encrypted)),
    };
    return JSON.stringify(wrapped);
  },

  async unwrapCalendarKeyWithPrivateKey(privateKey: CryptoKey, wrappedJson: string) {
    const wrapped = JSON.parse(wrappedJson) as PublicWrappedKey;
    const raw = await subtle().decrypt({ name: "RSA-OAEP" }, privateKey, asArrayBuffer(base64UrlToBytes(wrapped.ciphertext)));
    return importAesKey(new Uint8Array(raw));
  },

  async wrapCalendarKeyForInvite(calendarKey: CryptoKey, inviteSecret: string, token: string) {
    const key = await derivePbkdf2Key(inviteSecret, encoder.encode(`secureduo:invite:${token}:v1`));
    const raw = await exportAesKey(calendarKey);
    const encrypted = await aesEncrypt(key, raw, encoder.encode(`secureduo:invite-calendar-key:${token}:v1`));
    const wrapped: InviteWrappedKey = {
      version: 1,
      algorithm: AES_ALGORITHM,
      kdf: "PBKDF2-SHA256",
      iterations: PBKDF2_ITERATIONS,
      iv: encrypted.iv,
      ciphertext: encrypted.ciphertext,
    };
    return JSON.stringify(wrapped);
  },

  async unwrapCalendarKeyFromInvite(wrappedJson: string, inviteSecret: string, token: string) {
    const wrapped = JSON.parse(wrappedJson) as InviteWrappedKey;
    const key = await derivePbkdf2Key(inviteSecret, encoder.encode(`secureduo:invite:${token}:v1`), wrapped.iterations);
    const raw = await subtle().decrypt(
      {
        name: "AES-GCM",
        iv: asArrayBuffer(base64UrlToBytes(wrapped.iv)),
        additionalData: asArrayBuffer(encoder.encode(`secureduo:invite-calendar-key:${token}:v1`)),
      },
      key,
      asArrayBuffer(base64UrlToBytes(wrapped.ciphertext))
    );
    return importAesKey(new Uint8Array(raw));
  },
};
