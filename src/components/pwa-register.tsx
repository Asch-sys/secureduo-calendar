"use client";

import { useEffect } from "react";

import { flushOutbox } from "@/lib/storage/sync";

export function PwaRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    if (process.env.NODE_ENV !== "production") {
      navigator.serviceWorker
        .getRegistrations()
        .then((registrations) => Promise.all(registrations.map((registration) => registration.unregister())))
        .catch(() => undefined);

      caches
        .keys()
        .then((keys) => Promise.all(keys.filter((key) => key.startsWith("secureduo-")).map((key) => caches.delete(key))))
        .catch(() => undefined);
      return;
    }

    navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    navigator.serviceWorker.addEventListener("message", (event) => {
      if (event.data?.type === "SECUREDUO_SYNC_OUTBOX") {
        flushOutbox().catch(() => undefined);
      }
    });
  }, []);

  return null;
}
