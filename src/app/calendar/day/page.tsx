import { redirect } from "next/navigation";

import { CalendarDashboard } from "@/components/calendar/calendar-dashboard";
import { getCurrentUser } from "@/lib/auth/session";

export default async function CalendarDayPage() {
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  return <CalendarDashboard mode="day" />;
}
