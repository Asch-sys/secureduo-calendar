import { redirect } from "next/navigation";

import { CalendarsClient } from "@/components/calendars/calendars-client";
import { getCurrentUser, toPublicUser } from "@/lib/auth/session";

export default async function CalendarsPage() {
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  return <CalendarsClient user={toPublicUser(current.user)} />;
}
