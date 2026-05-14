import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentUser } from "@/lib/auth/session";

export default async function SecurityPage() {
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  return (
    <main className="mx-auto w-full max-w-3xl px-3 pb-28 pt-5 sm:px-4 md:pb-32">
      <section className="mb-6">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-md bg-primary text-primary-foreground">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <h1 className="text-2xl font-semibold">Sécurité</h1>
        <p className="text-sm text-muted-foreground">Votre agenda est protégé sur cet appareil.</p>
      </section>

      <div className="grid gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Ce qui est protégé</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p>Les titres, descriptions, lieux et notes sont chiffrés avant l&apos;envoi.</p>
            <p>Le serveur stocke des blobs chiffrés et ne reçoit pas ces champs en clair.</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Ce qui reste visible</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p>Les horaires, membres, emails et dates de synchronisation restent visibles par le serveur.</p>
            <p>L&apos;application est un MVP pour usage personnel, couple, famille ou petit groupe.</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Invitations</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p>Toute personne ayant le lien complet peut rejoindre avant expiration.</p>
            <p>Les invitations sont à usage unique et peuvent être révoquées.</p>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
