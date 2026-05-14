import { apiFetch } from "@/lib/api/client";
import { keyring } from "@/lib/crypto/keyring";

function normalizeMessage(cause: unknown) {
  return cause instanceof Error
    ? cause.message
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
    : "";
}

export function isDeviceKeyUnavailable(cause: unknown) {
  const message = normalizeMessage(cause);
  return message.includes("appareil non deverrouille") || message.includes("deverrouille");
}

export async function endBrowserSession(redirectTo = "/login") {
  keyring.clear();
  await apiFetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
  window.location.assign(redirectTo);
}
