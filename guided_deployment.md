# Guided Deployment: SecureDuo Calendar on Vercel + Neon

This guide walks through a zero-initial-cost deployment of SecureDuo Calendar using:

- Vercel Hobby for the Next.js app and API routes
- Neon Free for Postgres
- Drizzle migrations
- Secure environment variables
- HTTPS, PWA install support, and production smoke tests

The MVP is intended for personal use, a couple, a family, or a small group. It is not sized or audited for a large public service.

## 0. What You Will Deploy

SecureDuo Calendar is a web-first PWA. The browser encrypts event details before sending them to the server.

The deployed architecture is:

```text
Browser / PWA
  |
  | HTTPS
  v
Vercel Next.js app
  |  - App Router pages
  |  - API routes
  |  - httpOnly session cookies
  |
  v
Neon Postgres
  - users
  - sessions
  - calendars
  - members
  - invites
  - encrypted event blobs
```

The server stores encrypted event data and metadata. It must never receive event title, description, location, or notes in plaintext.

## 1. Prerequisites

Install or create these first:

1. Node.js 22 or newer.
2. npm.
3. A GitHub account.
4. A Vercel account.
5. A Neon account.
6. Git installed locally.

From the project folder, confirm Node and npm work:

```bash
node --version
npm --version
```

Then install dependencies:

```bash
npm install
```

Run the local quality checks before thinking about deployment:

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm audit --audit-level=moderate
```

Expected result:

- lint passes
- TypeScript passes
- tests pass
- build passes
- audit reports `found 0 vulnerabilities`

## 2. Understand The Required Environment Variables

The app needs three environment variables.

```bash
DATABASE_URL="postgresql://user:password@host/db?sslmode=require"
SESSION_SECRET="a-long-random-secret-at-least-32-characters"
NEXT_PUBLIC_APP_URL="https://your-app.vercel.app"
```

### DATABASE_URL

This is the Neon Postgres connection string.

Use the pooled Neon connection string if available for serverless workloads. Keep `sslmode=require`.

### SESSION_SECRET

This signs and hashes session-related data server-side. It must be private.

Generate one locally:

```bash
node -e "console.log(crypto.randomBytes(48).toString('base64url'))"
```

Never put `SESSION_SECRET` in client code. Never prefix it with `NEXT_PUBLIC_`.

### NEXT_PUBLIC_APP_URL

This is the public URL of the deployed app.

For the first deploy it will usually be:

```bash
https://your-project-name.vercel.app
```

If you later add a custom domain, update this value and redeploy.

## 3. Create The Neon Database

1. Sign in to Neon.
2. Create a new project.
3. Choose the Free plan.
4. Pick the nearest region to you or your expected users.
5. Create the database.
6. Open the connection details.
7. Copy the Postgres connection string.

Make sure the URL looks similar to:

```bash
postgresql://user:password@ep-example-pooler.region.aws.neon.tech/dbname?sslmode=require
```

If Neon shows both pooled and direct connection strings:

- use pooled for the deployed Vercel app;
- direct is usually fine for local migrations if Neon recommends it for your setup.

## 4. Prepare Local `.env.local`

Create your local env file:

```bash
cp .env.example .env.local
```

On Windows PowerShell, if `cp` is not available:

```powershell
Copy-Item .env.example .env.local
```

Edit `.env.local`:

```bash
DATABASE_URL="your-neon-url"
SESSION_SECRET="your-generated-session-secret"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

Do not commit `.env.local`. It is ignored by `.gitignore`.

## 5. Run Database Migrations

The initial SQL migration is in:

```text
drizzle/0000_initial_secureduo.sql
```

Run:

```bash
npm run db:migrate
```

If the migration succeeds, Neon now has these tables:

- `users`
- `sessions`
- `calendars`
- `calendar_members`
- `calendar_invites`
- `events`

If migration fails, check:

1. `DATABASE_URL` is set in `.env.local`.
2. The Neon database is awake.
3. The URL includes `sslmode=require`.
4. Your network can reach Neon.

## 6. Test Locally Against Neon

Start the app:

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

Smoke test:

1. Register user A.
2. Create a shared calendar.
3. Create an invitation link.
4. Open a private browser window.
5. Register user B.
6. Paste the full invitation link, including the `#secret=...` fragment.
7. Accept the invitation.
8. As A, create an event.
9. As B, verify the event appears.
10. As B, edit the event.
11. As A, verify the update appears.

Important: the invitation link must include the fragment after `#`. Without it, the browser cannot decrypt the invited calendar key.

## 7. Push The Project To GitHub

From the project directory:

```bash
git init
git add .
git commit -m "Initial SecureDuo Calendar app"
```

Create a GitHub repository, then connect it:

```bash
git remote add origin https://github.com/YOUR_USERNAME/secureduo-calendar.git
git branch -M main
git push -u origin main
```

Before pushing, confirm secrets are not included:

```bash
git status --short
```

You should not see `.env.local` staged.

## 8. Create The Vercel Project

1. Sign in to Vercel.
2. Choose `Add New Project`.
3. Import the GitHub repository.
4. Keep the framework preset as Next.js.
5. Keep the root directory as the repository root if this repo only contains SecureDuo.
6. If this project is inside a larger monorepo, set root directory to:

```text
secureduo-calendar
```

7. Do not deploy yet if environment variables are missing.

## 9. Add Vercel Environment Variables

In Vercel project settings, add:

```bash
DATABASE_URL="your-neon-production-url"
SESSION_SECRET="your-generated-production-secret"
NEXT_PUBLIC_APP_URL="https://your-project-name.vercel.app"
```

Add them for:

- Production
- Preview
- Development, optional but useful if you use `vercel dev`

Use a strong, separate `SESSION_SECRET` for production.

Do not expose `DATABASE_URL` or `SESSION_SECRET` with `NEXT_PUBLIC_`.

## 10. Deploy On Vercel

Trigger the first deploy from the Vercel dashboard or push to `main`.

Vercel should run:

```bash
npm install
npm run build
```

The expected build output includes routes like:

```text
/api/auth/login
/api/auth/register
/api/calendars
/api/calendars/[calendarId]/events
/calendar
/invite/[token]
```

If the build fails, check the Vercel logs first. Common causes:

- missing environment variables;
- wrong project root directory;
- dependency installation failed;
- TypeScript error introduced after local checks.

## 11. Run Production Migrations

If you already ran migrations locally against the same Neon database used by production, this step is done.

If production uses a different Neon branch or database, run migrations against that database.

Option A: run from your machine:

```bash
DATABASE_URL="your-production-neon-url" npm run db:migrate
```

On Windows PowerShell:

```powershell
$env:DATABASE_URL="your-production-neon-url"
npm run db:migrate
Remove-Item Env:\DATABASE_URL
```

Option B: temporarily put the production `DATABASE_URL` in `.env.local`, run:

```bash
npm run db:migrate
```

Then restore your local development value.

Be careful: migrations modify the database in `DATABASE_URL`.

## 12. Update NEXT_PUBLIC_APP_URL After First Deploy

After Vercel gives you the real deployment URL, verify `NEXT_PUBLIC_APP_URL`.

For example:

```bash
NEXT_PUBLIC_APP_URL="https://secureduo-calendar.vercel.app"
```

If you change it:

1. Save the environment variable in Vercel.
2. Redeploy the app.

This matters for generated invitation links.

## 13. Production Smoke Test

Open the deployed URL in a normal browser:

```text
https://your-project-name.vercel.app
```

Test the core path:

1. Open `/register`.
2. Create user A.
3. Create a calendar during onboarding.
4. Create an invitation link.
5. Copy the full link.
6. Open another browser, profile, or private window.
7. Create user B.
8. Paste the full invitation link.
9. Accept the invitation.
10. Create an event as A.
11. Confirm B can see it.
12. Edit the event as B.
13. Confirm A can see the edit.
14. Try opening the calendar as a third user C.
15. Confirm C cannot access it.

Also test:

- logout;
- logout and clear local keys;
- offline page behavior;
- install prompt on mobile if the browser supports it.

## 14. PWA Checks

The PWA files are:

```text
public/manifest.json
public/sw.js
public/icons/icon-192.svg
public/icons/icon-512.svg
```

Production PWA checks:

1. Open the deployed app over HTTPS.
2. Open browser devtools.
3. Check the Application tab.
4. Confirm the manifest loads.
5. Confirm the service worker registers.
6. Go offline in devtools.
7. Reload a previously visited page.
8. Confirm the offline shell appears or cached shell loads.

Mobile install:

- Android Chrome should show install support when criteria are met.
- iOS Safari uses Share then Add to Home Screen.

Push notifications are intentionally not part of this MVP.

## 15. Security Checks Before Sharing

Before giving the app to anyone:

1. Confirm `SESSION_SECRET` is set in Vercel.
2. Confirm production uses HTTPS.
3. Confirm `DATABASE_URL` is not committed.
4. Confirm `.env.local` is not committed.
5. Confirm `npm audit --audit-level=moderate` is clean.
6. Confirm `SECURITY.md` matches what you are comfortable telling users.
7. Confirm invitation links expire.
8. Confirm invitation links are single-use.
9. Confirm a third user cannot read another calendar.

Remember the MVP security limits:

- event details are encrypted;
- event times remain visible to the server;
- emails and membership metadata remain visible to the server;
- a stolen full invitation link can be used before expiration;
- a compromised unlocked device can expose data;
- lost local keys may mean lost access.

## 16. Custom Domain, Optional

In Vercel:

1. Open the project.
2. Go to Domains.
3. Add your domain.
4. Follow Vercel DNS instructions.
5. Wait for verification.
6. Update `NEXT_PUBLIC_APP_URL` to the custom domain.
7. Redeploy.

Example:

```bash
NEXT_PUBLIC_APP_URL="https://calendar.example.com"
```

Then create a new invitation link and confirm it uses the custom domain.

## 17. Neon Free Plan Notes

Neon Free is enough for the MVP, but expect limits.

Design assumptions:

- few users;
- small number of calendars;
- small event blobs;
- no analytics warehouse;
- no large public launch.

If the database sleeps, the first request after inactivity may be slower. That is acceptable for the zero-cost MVP.

## 18. Vercel Hobby Notes

Vercel Hobby is enough for a personal MVP.

Watch for:

- function execution limits;
- bandwidth limits;
- build limits;
- preview deployment usage;
- serverless cold starts.

Do not treat this deployment as production infrastructure for a large public app without revisiting architecture, rate limiting, monitoring, backups, and audit requirements.

## 19. Backups And Recovery

For a personal MVP, create a simple backup habit:

1. Use Neon backups or branch features if available on your plan.
2. Export the database before risky migrations.
3. Keep migration files in Git.
4. Do not rotate or delete user keys casually.

Important: encrypted event content may be unrecoverable if users lose their local protected private keys.

## 20. Troubleshooting

### Registration fails

Check:

- migrations ran;
- `DATABASE_URL` is correct;
- Neon is reachable;
- Vercel logs do not show database connection errors.

### Localhost still shows the app after stopping `npm run dev`

This can happen during local PWA testing because a service worker may serve a cached app shell.

In development, the app now unregisters its service worker and clears SecureDuo caches automatically, but an older cached version may still need manual cleanup once.

In Chrome or Edge:

1. Open `http://localhost:3000`.
2. Open DevTools.
3. Go to Application.
4. Open Service Workers.
5. Click Unregister for `localhost:3000`.
6. Open Storage or Clear storage.
7. Click Clear site data.
8. Stop `npm run dev`.
9. Start it again:

```bash
npm run dev
```

Use one local URL consistently:

```text
http://localhost:3000
```

Avoid switching between `localhost` and `127.0.0.1` during the same local test session.

If a real Node process is still listening on port 3000, find it:

```powershell
netstat -ano | findstr :3000
```

Then stop the listed PID:

```powershell
taskkill /PID YOUR_PID /F
```

### Login works locally but not on Vercel

Check:

- `SESSION_SECRET` exists in Vercel;
- the app is served over HTTPS;
- cookies are not blocked by the browser;
- the domain matches the URL you are using.

### Invitation opens but cannot be accepted

Check:

- the copied link includes `#secret=...`;
- the invite has not expired;
- the invite was not already used;
- the calendar does not already have two members.

### Event appears as impossible to decrypt

Possible causes:

- the device has not been unlocked;
- the private key is missing from this browser;
- the wrong account accepted the invitation;
- local keys were cleared;
- event data or AAD was corrupted.

### PWA does not install

Check:

- app is on HTTPS;
- `manifest.json` loads;
- icons load;
- service worker registers;
- browser supports install prompts.

### Build fails on Vercel

Run locally:

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Then compare local errors with Vercel logs.

## 21. Safe Update Workflow

For future changes:

1. Create a branch.
2. Make code changes.
3. Run:

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm audit --audit-level=moderate
```

4. If the database schema changed, generate or write a migration.
5. Test locally against a Neon branch if possible.
6. Merge to `main`.
7. Let Vercel deploy.
8. Run production smoke tests.

## 22. Final Deployment Checklist

Use this checklist before sending the app link to the second person.

```text
[ ] Neon project created
[ ] DATABASE_URL copied with sslmode=require
[ ] SESSION_SECRET generated
[ ] .env.local created locally
[ ] npm install completed
[ ] npm run db:migrate completed
[ ] npm run lint passed
[ ] npm run typecheck passed
[ ] npm test passed
[ ] npm run build passed
[ ] npm audit --audit-level=moderate passed
[ ] GitHub repository pushed
[ ] Vercel project imported
[ ] Vercel environment variables configured
[ ] Vercel production deploy passed
[ ] NEXT_PUBLIC_APP_URL matches deployed URL
[ ] Production registration works
[ ] Calendar creation works
[ ] Invitation link works
[ ] Second user can accept invitation
[ ] Shared event sync works
[ ] Third user cannot access the calendar
[ ] PWA manifest and service worker load
[ ] SECURITY.md has been read
```

Once all items are checked, the MVP is ready for real personal use.
