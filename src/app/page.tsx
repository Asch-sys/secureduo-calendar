import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth/session";

export default async function HomePage() {
  const current = await getCurrentUser();
  redirect(current ? "/calendar" : "/login");
}
