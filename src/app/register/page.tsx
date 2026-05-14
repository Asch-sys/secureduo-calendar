import Link from "next/link";

import { RegisterForm } from "@/components/auth/register-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function RegisterPage() {
  return (
    <main className="mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-md items-center px-3 py-8 sm:px-4 sm:py-10">
      <Card className="w-full">
        <CardHeader>
          <CardTitle>Créer un compte</CardTitle>
          <CardDescription>Un compte, puis un agenda partagé en deux étapes.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <RegisterForm />
          <p className="text-center text-sm text-muted-foreground">
            Déjà inscrit ?{" "}
            <Link className="font-semibold text-primary" href="/login">
              Se connecter
            </Link>
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
