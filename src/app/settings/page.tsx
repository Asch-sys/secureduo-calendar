import { redirect } from "next/navigation";

import { SettingsClient } from "@/components/settings/settings-client";
import { getCurrentUser, toPublicUser } from "@/lib/auth/session";

export default async function SettingsPage() {
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  return <SettingsClient user={toPublicUser(current.user)} />;
}
