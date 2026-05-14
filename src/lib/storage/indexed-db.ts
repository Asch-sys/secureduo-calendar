import type { EncryptedPrivateKeyRecord } from "@/lib/crypto/crypto-service";

const DB_NAME = "secureduo-calendar";
const DB_VERSION = 2;

export type CachedEncryptedEvent = {
  cacheKey: string;
  calendarId: string;
  event: unknown;
  updatedAt: string;
};

export type OutboxItem = {
  id: string;
  method: "PUT" | "POST" | "PATCH" | "DELETE";
  url: string;
  body?: unknown;
  createdAt: string;
};

export type LocalTaskRecord = {
  id: string;
  kind: "task" | "shopping" | "note";
  title: string;
  details?: string;
  dueDate?: string;
  done: boolean;
  createdAt: string;
  updatedAt: string;
};

function requestToPromise<T>(request: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function txDone(tx: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export async function openSecureDuoDb() {
  if (typeof indexedDB === "undefined") {
    throw new Error("IndexedDB indisponible.");
  }

  const request = indexedDB.open(DB_NAME, DB_VERSION);
  request.onupgradeneeded = () => {
    const db = request.result;

    if (!db.objectStoreNames.contains("privateKeys")) {
      db.createObjectStore("privateKeys", { keyPath: "userId" });
    }
    if (!db.objectStoreNames.contains("eventCache")) {
      const store = db.createObjectStore("eventCache", { keyPath: "cacheKey" });
      store.createIndex("calendarId", "calendarId", { unique: false });
    }
    if (!db.objectStoreNames.contains("outbox")) {
      db.createObjectStore("outbox", { keyPath: "id" });
    }
    if (!db.objectStoreNames.contains("syncState")) {
      db.createObjectStore("syncState", { keyPath: "calendarId" });
    }
    if (!db.objectStoreNames.contains("tasks")) {
      const store = db.createObjectStore("tasks", { keyPath: "id" });
      store.createIndex("updatedAt", "updatedAt", { unique: false });
    }
  };

  return requestToPromise(request);
}

export async function saveEncryptedPrivateKey(userId: string, encryptedPrivateKey: EncryptedPrivateKeyRecord) {
  const db = await openSecureDuoDb();
  const tx = db.transaction("privateKeys", "readwrite");
  tx.objectStore("privateKeys").put({ userId, encryptedPrivateKey, updatedAt: new Date().toISOString() });
  await txDone(tx);
  db.close();
}

export async function loadEncryptedPrivateKey(userId: string) {
  const db = await openSecureDuoDb();
  const tx = db.transaction("privateKeys", "readonly");
  const record = await requestToPromise<{ userId: string; encryptedPrivateKey: EncryptedPrivateKeyRecord } | undefined>(
    tx.objectStore("privateKeys").get(userId)
  );
  db.close();
  return record?.encryptedPrivateKey ?? null;
}

export async function clearLocalSecrets() {
  const db = await openSecureDuoDb();
  const tx = db.transaction(["privateKeys", "eventCache", "outbox", "syncState"], "readwrite");
  tx.objectStore("privateKeys").clear();
  tx.objectStore("eventCache").clear();
  tx.objectStore("outbox").clear();
  tx.objectStore("syncState").clear();
  await txDone(tx);
  db.close();
}

export async function cacheEncryptedEvents(calendarId: string, events: Array<{ id: string; updatedAt: string } & Record<string, unknown>>) {
  const db = await openSecureDuoDb();
  const tx = db.transaction("eventCache", "readwrite");
  const store = tx.objectStore("eventCache");
  events.forEach((event) => {
    store.put({
      cacheKey: `${calendarId}:${event.id}`,
      calendarId,
      event,
      updatedAt: event.updatedAt,
    });
  });
  await txDone(tx);
  db.close();
}

export async function loadCachedEncryptedEvents(calendarId: string) {
  const db = await openSecureDuoDb();
  const tx = db.transaction("eventCache", "readonly");
  const index = tx.objectStore("eventCache").index("calendarId");
  const rows = await requestToPromise<CachedEncryptedEvent[]>(index.getAll(calendarId));
  db.close();
  return rows.map((row) => row.event);
}

export async function enqueueOutbox(item: Omit<OutboxItem, "id" | "createdAt">) {
  const db = await openSecureDuoDb();
  const record: OutboxItem = {
    ...item,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  };
  const tx = db.transaction("outbox", "readwrite");
  tx.objectStore("outbox").put(record);
  await txDone(tx);
  db.close();

  const registration = await navigator.serviceWorker?.ready.catch(() => null);
  const syncRegistration = registration as (ServiceWorkerRegistration & { sync?: { register: (tag: string) => Promise<void> } }) | null;
  await syncRegistration?.sync?.register("secureduo-outbox").catch(() => undefined);
  return record;
}

export async function listOutbox() {
  const db = await openSecureDuoDb();
  const tx = db.transaction("outbox", "readonly");
  const rows = await requestToPromise<OutboxItem[]>(tx.objectStore("outbox").getAll());
  db.close();
  return rows.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function removeOutboxItem(id: string) {
  const db = await openSecureDuoDb();
  const tx = db.transaction("outbox", "readwrite");
  tx.objectStore("outbox").delete(id);
  await txDone(tx);
  db.close();
}

export async function saveLastSync(calendarId: string, lastSyncAt: string) {
  const db = await openSecureDuoDb();
  const tx = db.transaction("syncState", "readwrite");
  tx.objectStore("syncState").put({ calendarId, lastSyncAt });
  await txDone(tx);
  db.close();
}

export async function loadLastSync(calendarId: string) {
  const db = await openSecureDuoDb();
  const tx = db.transaction("syncState", "readonly");
  const record = await requestToPromise<{ calendarId: string; lastSyncAt: string } | undefined>(
    tx.objectStore("syncState").get(calendarId)
  );
  db.close();
  return record?.lastSyncAt ?? null;
}

export async function listLocalTasks() {
  const db = await openSecureDuoDb();
  const tx = db.transaction("tasks", "readonly");
  const rows = await requestToPromise<LocalTaskRecord[]>(tx.objectStore("tasks").getAll());
  db.close();
  return rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function saveLocalTask(task: LocalTaskRecord) {
  const db = await openSecureDuoDb();
  const tx = db.transaction("tasks", "readwrite");
  tx.objectStore("tasks").put(task);
  await txDone(tx);
  db.close();
}

export async function deleteLocalTask(id: string) {
  const db = await openSecureDuoDb();
  const tx = db.transaction("tasks", "readwrite");
  tx.objectStore("tasks").delete(id);
  await txDone(tx);
  db.close();
}
