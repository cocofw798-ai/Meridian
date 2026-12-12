# Meridian

A modular business operations platform for small businesses (2–20 people).
The long-term workflow is _inquiry → lead → quote → job → expenses → invoice → payment_.

This repository contains **M0: the secure platform foundation**:
authentication, organizations, memberships and roles, secure invitations,
database-enforced multi-tenant isolation, a minimal Customers (contacts)
resource, an audit log and a mobile-first application shell; and **M1: inquiries and leads**
(a public inquiry form per organization, a lead pipeline new → contacted → quoted → won/lost,
notes, and converting a lead into a customer); and **M2: quotes** (line items with tax in integer
cents, a secure customer link to accept or decline, and dashboard totals); and **M3: invoices**
(gapless numbering assigned on sending, payment details, paid/void tracking, overdue detection,
and a secure customer link). The app can be installed on a phone's home screen.

- **How we get paying customers: [`docs/LAUNCH_PLAN.md`](docs/LAUNCH_PLAN.md)**
- Architecture and security model: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)
- Database migrations (source of truth): [`supabase/migrations/`](supabase/migrations)
- Database security tests: [`supabase/tests/security_tests.sql`](supabase/tests/security_tests.sql)

## Stack

Next.js 16 (App Router, TypeScript strict, Tailwind CSS 4) · Supabase (PostgreSQL, Auth, Row Level Security) · `@supabase/ssr` · Zod.
No paid services, and no secret/service-role key is used anywhere.

---

## Setup from a phone (no laptop or terminal needed)

You need three free accounts: **GitHub** (code), **Supabase** (database and logins) and **Vercel** (hosting).
Do everything below in your phone's browser. Desktop mode (browser menu → "Desktop site") helps on the Supabase and Vercel dashboards.

### 1. Create the Supabase project

1. Go to supabase.com → **Start your project** → sign in with GitHub.
2. **New project**. Name it `meridian-dev`, pick the region closest to you and generate a strong database password (save it in your password manager). Free plan.
3. Wait until the project is ready.

### 2. Give GitHub access to the database

Pasting long SQL into Supabase's editor tends to crash phone browsers, so a
GitHub button applies the migrations and runs the security tests for you.

1. Supabase → **Connect** (top of the project page) → **Connection string** → choose **Session pooler**. Copy the URI. It looks like
   `postgresql://postgres.abcdefgh:[YOUR-PASSWORD]@aws-0-….pooler.supabase.com:5432/postgres`.
2. Replace `[YOUR-PASSWORD]` with your database password (the one from step 1). If you've forgotten it, reset it under Project Settings → Database.
3. GitHub → this repo → **Settings → Secrets and variables → Actions → New repository secret**. Name: `SUPABASE_DB_URL`. Value: the full URI.

### 3. Create the database and run the security tests

GitHub → **Actions** → **Database** (left list) → **Run workflow** → keep "apply migrations, then run security tests" → **Run workflow**.
Open the run after about a minute. A green tick means the tables were created and the security checks passed against your real database.
Run it again after every new migration. Already-applied migrations are skipped.

(Alternative on a computer: paste each file in `supabase/migrations/`, then `supabase/tests/security_tests.sql`, into the Supabase SQL Editor.)

### 4. Configure authentication

In Supabase → **Authentication**:

- **Sign In / Providers → Email**: keep the email provider enabled, and keep **Confirm email ON**. Invitations rely on verified email addresses.
- **URL Configuration**:
  - _Site URL_: your Vercel address (step 5), for example `https://meridian-yourname.vercel.app`
  - _Redirect URLs_: add `https://meridian-yourname.vercel.app/**` (and `http://localhost:3000/**` if you ever run it locally).

Supabase's built-in email sender only mails your own Supabase team, so other people can't confirm their sign-up. Before going public, connect a free SMTP sender: see [docs/AUTH_EMAILS.md](docs/AUTH_EMAILS.md).

### 5. Deploy on Vercel

1. vercel.com → sign up with GitHub → **Add New… → Project** → import `Meridian`.
2. Before deploying, open **Environment Variables** and add the three variables from [`.env.example`](.env.example):
   - `NEXT_PUBLIC_SUPABASE_URL`: Supabase → Project Settings → API (or the **Connect** button) → Project URL
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: Supabase → Project Settings → API Keys → Publishable key (or the legacy "anon" key)
   - `NEXT_PUBLIC_SITE_URL`: the Vercel address, without a trailing slash
3. **Deploy**. Every push to the production branch redeploys automatically.
4. Go back to step 4 and make sure the Site URL / Redirect URLs match the real Vercel address.

### 6. Try it

Register → confirm your email → create an organization → add a customer → Members → invite a second email address → open the link while signed in as that address.

---

## Checks

Every push runs GitHub Actions ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)):

| Job | What it does |
| --- | --- |
| Type check, lint, build | `npm run typecheck`, `npm run lint`, `npm run build` |
| Database security tests | Applies all migrations to a fresh PostgreSQL 16 (with a stub of Supabase's `auth` schema) and runs `supabase/tests/security_tests.sql` |

See the results on GitHub under the **Actions** tab.

On a computer with Node 22 and PostgreSQL:

```bash
npm ci
npm run check                                   # typecheck + lint + build
DATABASE_URL=postgres://… npm run test:db       # EMPTY scratch database only, never Supabase
cp .env.example .env.local && npm run dev       # local dev against your Supabase project
```

## Project structure

```
src/
  proxy.ts                 refreshes the auth session; redirects signed-out users
  app/
    (auth)/                login, register, forgot/reset password, check-email
    auth/confirm/          landing route for links in Supabase emails
    organizations/         organization list and creation
    invite/[token]/        accept an invitation
    o/[orgId]/             the app: overview, leads, quotes, customers, members, settings
    f/ q/ i/[key]/         public inquiry form, quote and invoice pages (no login)
  modules/                 one folder per domain: schema.ts (Zod), queries.ts, actions.ts
    auth/ organizations/ members/ invitations/ contacts/ leads/ inquiry-forms/ quotes/ invoices/
  components/              ui/ (design system), org/ (domain components)
  lib/                     supabase clients, auth helpers, env, permissions
supabase/
  migrations/              SQL, applied in filename order
  tests/                   security tests (+ local/ stub for plain PostgreSQL)
scripts/test-db.sh         runs migrations + security tests on a scratch database
```

## Rules for changing the database

- Never edit a migration that has been applied to a real project. Add a new, later-dated file.
- New organization-owned tables follow the pattern documented at the top of
  `20261208000400_contacts.sql`, and need tests in `security_tests.sql`.
- Money: integer minor units (`bigint` cents) plus a `currency_code`. Never floating point.
