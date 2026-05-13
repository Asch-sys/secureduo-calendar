import Link from "next/link";

import { LoginForm } from "@/components/auth/login-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-md items-center px-4 py-10">
      <Card className="w-full">
        <CardHeader>
          <CardTitle>Connexion</CardTitle>
          <CardDescription>Votre agenda est protege sur cet appareil.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <LoginForm />
          <p className="text-center text-sm text-muted-foreground">
            Nouveau ?{" "}
            <Link className="font-semibold text-primary" href="/register">
              Creer un compte
            </Link>
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
