import { redirect } from "next/navigation";

import { TasksClient } from "@/components/tasks/tasks-client";
import { getCurrentUser } from "@/lib/auth/session";

export default async function TasksPage() {
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  return <TasksClient />;
}
