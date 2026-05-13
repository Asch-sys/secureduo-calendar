# SecureDuo Calendar

Agenda partage PWA pour deux personnes, concu pour Vercel Hobby + Neon Postgres Free.

## Stack

- Next.js App Router, TypeScript, React
- Tailwind CSS + composants shadcn/ui locaux
- API Routes Next.js
- Neon Postgres Free + Drizzle ORM
- Cookies de session httpOnly
- Web Crypto API cote client
- IndexedDB pour cache chiffre et file hors ligne
- PWA avec `manifest.json` et `public/sw.js`

## Installation locale

```bash
npm install
cp .env.example .env.local
```

Renseignez :

```bash
DATABASE_URL="postgresql://..."
SESSION_SECRET="une-valeur-aleatoire-d-au-moins-32-caracteres"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

Appliquez la migration :

```bash
npm run db:migrate
```

Lancez l'app :

```bash
npm run dev
```

## Scripts

```bash
npm run dev
npm run build
npm run typecheck
npm run test
npm run db:generate
npm run db:migrate
```

## MVP

Fonctionnalites incluses :

- inscription/connexion email + mot de passe ;
- session par cookie httpOnly ;
- creation d'un calendrier partage ;
- limite claire a 2 personnes par calendrier ;
- invitation par lien copiable, sans email transactionnel ;
- creation, modification, suppression logique d'evenements ;
- chiffrement client des titres, descriptions, lieux et notes ;
- cache IndexedDB des blobs chiffres ;
- file d'attente hors ligne basique ;
- PWA installable.

La recurrence est preparee dans le modele chiffre, mais reste TODO cote interface.

## Deploiement Vercel

Voir [DEPLOYMENT.md](./DEPLOYMENT.md).

## Securite

Voir [SECURITY.md](./SECURITY.md). Le MVP n'est pas audite cryptographiquement.
