import Link from "next/link";
import { CalendarDays, LockKeyhole, Smartphone, Users } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentUser } from "@/lib/auth/session";

export default async function HomePage() {
  const current = await getCurrentUser();

  return (
    <main className="overflow-hidden">
      <section className="line-sheen hero-sheen relative flex min-h-[calc((100svh-16rem)*10/11)] items-center border-b border-border px-4 py-[4.32rem] sm:py-[5.23rem] lg:px-6 lg:py-[6.14rem]">
        <div className="ambient-field -z-10" />
        <div className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute left-0 top-12 hidden w-[26rem] -translate-x-1/3 rotate-[-5deg] rounded-lg border border-border bg-card/55 p-3 opacity-70 shadow-soft md:block">
            <MockMonth compact />
          </div>
          <div className="absolute right-0 top-20 hidden w-[25rem] translate-x-1/4 rotate-[4deg] rounded-lg border border-border bg-card/60 p-3 opacity-75 shadow-soft lg:block">
            <MockList />
          </div>
        </div>

        <div className="mx-auto flex w-full max-w-4xl flex-col items-center text-center">
          <p className="mb-4 rounded-sm border border-border bg-background/80 px-3 py-1 text-sm font-medium text-primary backdrop-blur">
            POC privé, web-first, installable
          </p>
          <h1 className="max-w-3xl text-4xl font-semibold tracking-normal text-foreground sm:text-6xl">
            SecureDuo Calendar
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
            Un agenda partagé minimaliste pour deux personnes, pensé comme une PWA simple et protégé côté navigateur.
            Ce projet est une preuve de concept : il n’est pas encore voué à être vendu ou utilisé pour des données sensibles.
          </p>
          <div className="mt-8 flex">
            <Button asChild size="lg" className="w-48">
              <Link href={current ? "/calendar" : "/register"}>Essayer le POC</Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="relative px-4 py-16 lg:px-6 lg:py-20">
        <div className="ambient-field -z-10 opacity-60" />
        <div className="mx-auto grid w-full max-w-screen-2xl gap-4 md:grid-cols-3">
          <Feature icon={LockKeyhole} title="Chiffrement côté client" text="Les titres, descriptions, lieux et notes sont chiffrés avant l’envoi au serveur." />
          <Feature icon={Users} title="Calendriers personnels ou partagés" text="Un compte peut cumuler plusieurs calendriers. Chaque calendrier partagé reste limité à deux membres dans ce MVP." />
          <Feature icon={Smartphone} title="PWA multi-plateforme" text="Utilisable sur navigateur moderne, ordinateur, tablette et mobile, avec installation possible." />
        </div>
      </section>

      <section className="line-sheen-top preview-sheen relative border-t border-border px-4 py-16 lg:px-6 lg:py-20">
        <div className="mx-auto w-full max-w-screen-2xl">
          <div className="mb-6">
            <p className="text-sm font-medium text-primary">Aperçus</p>
            <h2 className="text-3xl font-semibold tracking-normal">Une interface volontairement calme</h2>
          </div>
          <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
            <div className="organic-halo group">
              <Card className="calm-card h-full shadow-none">
                <CardHeader>
                  <CardTitle className="transition-colors duration-300 group-hover:text-[#2dd4bf]">Vue mensuelle combinée</CardTitle>
                </CardHeader>
                <CardContent>
                  <MockMonth />
                </CardContent>
              </Card>
            </div>
            <div className="organic-halo group">
              <Card className="calm-card h-full shadow-none">
                <CardHeader>
                  <CardTitle className="transition-colors duration-300 group-hover:text-[#2dd4bf]">Liste mobile</CardTitle>
                </CardHeader>
                <CardContent>
                  <MockList />
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

function Feature({ icon: Icon, title, text }: { icon: typeof LockKeyhole; title: string; text: string }) {
  return (
    <div className="organic-halo">
      <Card className="spark-surface h-full min-h-48 shadow-none">
        <CardHeader>
          <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Icon className="h-5 w-5" />
          </div>
          <CardTitle>{title}</CardTitle>
        </CardHeader>
        <CardContent className="text-sm leading-6 text-muted-foreground">{text}</CardContent>
      </Card>
    </div>
  );
}

function MockMonth({ compact = false }: { compact?: boolean }) {
  const days = Array.from({ length: compact ? 14 : 28 }, (_, index) => index + 1);
  return (
    <div className="rounded-lg border border-border bg-background/80 p-3">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2 font-semibold">
          <CalendarDays className="h-4 w-4 text-primary" />
          Février
        </div>
        <span className="text-xs text-muted-foreground">Synchronisé</span>
      </div>
      <div className="grid grid-cols-7 gap-1.5">
        {days.map((day) => (
          <div key={day} className="min-h-12 rounded-sm border border-border bg-card p-1 text-xs">
            <span className="font-medium">{day}</span>
            {(day === 6 || day === 18) && <div className="mt-2 truncate rounded-sm bg-accent px-1 py-0.5 text-[10px] text-accent-foreground">Dîner</div>}
            {day === 23 && <div className="mt-2 truncate rounded-sm bg-secondary px-1 py-0.5 text-[10px] text-secondary-foreground">Voyage</div>}
          </div>
        ))}
      </div>
    </div>
  );
}

function MockList() {
  return (
    <div className="space-y-3 rounded-lg border border-border bg-background/80 p-3">
      {[
        ["Aujourd’hui", "Rendez-vous", "Notre agenda"],
        ["Vendredi", "Train", "Personnel"],
        ["Samedi", "Courses", "Famille"],
      ].map(([day, title, calendar]) => (
        <div key={title} className="rounded-md border border-border bg-card p-3">
          <p className="text-xs font-medium text-primary">{calendar}</p>
          <p className="font-semibold">{title}</p>
          <p className="text-xs text-muted-foreground">{day} · 18:30</p>
        </div>
      ))}
    </div>
  );
}
