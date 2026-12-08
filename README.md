# Meridian

A modular business operations platform for small businesses (2–20 people).
The long-term workflow is _inquiry → lead → quote → job → expenses → invoice → payment_.

This repository currently contains **M0: the secure platform foundation**:
authentication, organizations, memberships and roles, secure invitations,
database-enforced multi-tenant isolation, a minimal Customers (contacts)
resource, an audit log and a mobile-first application shell.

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

### 2. Create the database (run the migrations)

In Supabase: **SQL Editor** → **New query**. Then, **one file at a time, in this order**:

1. `supabase/migrations/20261208000100_foundation.sql`
2. `supabase/migrations/20261208000200_identity_and_organizations.sql`
3. `supabase/migrations/20261208000300_invitations.sql`
4. `supabase/migrations/20261208000400_contacts.sql`

For each: open the file on GitHub → **Raw** → select all → copy → paste into the SQL editor → **Run**. You should see "Success. No rows returned".
If one fails, stop and report the error message. Don't run the later files.

### 3. Run the security tests against your real database

SQL Editor → New query → paste the whole of `supabase/tests/security_tests.sql` → **Run**.
The last result must say **`ALL SECURITY TESTS PASSED (78 assertions)`**. The script runs inside a transaction that is rolled back, so it leaves no test data behind.
Only run it on a development project.

### 4. Configure authentication

In Supabase → **Authentication**:

- **Sign In / Providers → Email**: keep the email provider enabled, and keep **Confirm email ON**. Invitations rely on verified email addresses.
- **URL Configuration**:
  - _Site URL_: your Vercel address (step 5), for example `https://meridian-yourname.vercel.app`
  - _Redirect URLs_: add `https://meridian-yourname.vercel.app/**` (and `http://localhost:3000/**` if you ever run it locally).

Supabase's built-in email sender is only for testing and has a low hourly limit. That's fine for M0. For real customers, connect a free SMTP provider later (Authentication → Emails → SMTP Settings).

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
    o/[orgId]/             the app: overview, customers, members, settings
  modules/                 one folder per domain: schema.ts (Zod), queries.ts, actions.ts
    auth/ organizations/ members/ invitations/ contacts/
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
