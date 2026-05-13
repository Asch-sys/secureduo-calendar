import { redirect } from "next/navigation";

import { OnboardingClient } from "@/components/onboarding-client";
import { getCurrentUser, toPublicUser } from "@/lib/auth/session";

export default async function OnboardingPage() {
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  return <OnboardingClient user={toPublicUser(current.user)} />;
}
