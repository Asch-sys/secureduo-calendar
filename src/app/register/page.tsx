import Link from "next/link";

import { RegisterForm } from "@/components/auth/register-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function RegisterPage() {
  return (
    <main className="mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-md items-center px-4 py-10">
      <Card className="w-full">
        <CardHeader>
          <CardTitle>Creer un compte</CardTitle>
          <CardDescription>Un compte, puis un agenda partage en deux etapes.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <RegisterForm />
          <p className="text-center text-sm text-muted-foreground">
            Deja inscrit ?{" "}
            <Link className="font-semibold text-primary" href="/login">
              Se connecter
            </Link>
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
