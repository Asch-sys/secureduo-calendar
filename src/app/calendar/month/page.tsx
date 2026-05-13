import { redirect } from "next/navigation";

import { CalendarDashboard } from "@/components/calendar/calendar-dashboard";
import { getCurrentUser, toPublicUser } from "@/lib/auth/session";

export default async function CalendarMonthPage() {
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  return <CalendarDashboard user={toPublicUser(current.user)} mode="month" />;
}
