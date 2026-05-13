import { apiFetch } from "@/lib/api/client";
import { listOutbox, removeOutboxItem } from "@/lib/storage/indexed-db";

export async function flushOutbox() {
  if (typeof navigator !== "undefined" && !navigator.onLine) return { flushed: 0, pending: 0 };

  const items = await listOutbox();
  let flushed = 0;

  for (const item of items) {
    try {
      await apiFetch(item.url, {
        method: item.method,
        body: item.body ? JSON.stringify(item.body) : undefined,
      });
      await removeOutboxItem(item.id);
      flushed += 1;
    } catch (error) {
      return { flushed, pending: items.length - flushed };
    }
  }

  return { flushed, pending: 0 };
}
