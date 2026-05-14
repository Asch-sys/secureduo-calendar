import { redirect } from "next/navigation";

import { EventEditor } from "@/components/events/event-editor";
import { getCurrentUser } from "@/lib/auth/session";

export default async function NewEventPage() {
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  return <EventEditor mode="new" />;
}
