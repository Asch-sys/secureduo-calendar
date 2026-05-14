import { redirect } from "next/navigation";

import { EventEditor } from "@/components/events/event-editor";
import { getCurrentUser } from "@/lib/auth/session";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function EditEventPage({ params }: Props) {
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  const { id } = await params;
  return <EventEditor mode="edit" eventId={id} />;
}
