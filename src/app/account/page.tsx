import Link from "next/link";
import { redirect } from "next/navigation";
import { Mail, Settings, ShieldCheck } from "lucide-react";

import { AccountActions } from "@/components/account/account-actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentUser, toPublicUser } from "@/lib/auth/session";

export default async function AccountPage() {
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  const user = toPublicUser(current.user);

  return (
    <main className="mx-auto w-full max-w-screen-xl px-3 pb-28 pt-5 sm:px-4 lg:px-6 md:pb-32">
      <section className="mb-6">
        <p className="text-sm font-medium text-primary">Profil</p>
        <h1 className="text-3xl font-semibold tracking-normal">Compte</h1>
        <p className="mt-2 text-sm text-muted-foreground">Gérez votre session, votre appareil et vos paramètres.</p>
      </section>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Card>
          <CardHeader>
            <CardTitle>Informations</CardTitle>
            <CardDescription>Compte connecté sur cet appareil.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-3 rounded-lg border border-border bg-muted p-3">
              <Mail className="h-5 w-5 text-primary" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{user.email}</p>
                <p className="text-xs text-muted-foreground">Créé le {new Date(user.createdAt).toLocaleDateString("fr-FR")}</p>
              </div>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <Button asChild variant="outline">
                <Link href="/settings">
                  <Settings className="h-4 w-4" />
                  Paramètres
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/calendars">Calendriers</Link>
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" />
              Appareil
            </CardTitle>
            <CardDescription>Les clés locales peuvent être effacées en quittant.</CardDescription>
          </CardHeader>
          <CardContent>
            <AccountActions />
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
