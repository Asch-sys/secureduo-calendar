# Deploiement Vercel + Neon

Pour une procedure tres detaillee, utilisez aussi [guided_deployment.md](./guided_deployment.md).

## 1. Creer la base Neon

1. Creez un projet Neon Free.
2. Copiez l'URL Postgres avec SSL.
3. Gardez le plan gratuit pour un usage personnel, couple, famille ou petit groupe.

## 2. Configurer Vercel

Variables d'environnement :

```bash
DATABASE_URL="postgresql://user:password@host/db?sslmode=require"
SESSION_SECRET="generez-une-valeur-forte-au-moins-32-caracteres"
NEXT_PUBLIC_APP_URL="https://votre-app.vercel.app"
```

Ne mettez jamais `SESSION_SECRET` dans le code client.

## 3. Migrer la base

Depuis votre machine :

```bash
npm install
npm run db:migrate
```

Ou lancez la migration depuis un job de deploiement controle.

## 4. Deployer

```bash
vercel
vercel --prod
```

## Limites gratuites

Vercel Hobby et Neon Free ont des limites de calcul, stockage, connexions et mise en veille. Le MVP est concu pour un usage prive, pas pour une application publique massive.

## Notes PWA

Les notifications push ne sont pas promises dans ce MVP. Le service worker fournit un shell hors ligne et relaie la synchronisation de la file locale quand le navigateur le permet.
