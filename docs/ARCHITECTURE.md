# Meridian architecture (M0)

## Shape of the system

A **modular monolith**: one Next.js application, one PostgreSQL database.
Each business domain lives in `src/modules/<domain>/`:

| File | Purpose |
| --- | --- |
| `schema.ts` | Zod input schemas, shared by forms and server actions |
| `queries.ts` | Server-only reads (`import "server-only"`) |
| `actions.ts` | Server Actions (`"use server"`), the only way the UI changes data |

Modules talk to each other through these exported functions, never by
reaching into each other's tables from UI code. Future modules (leads,
quotes, jobs, invoices) follow the same layout. This keeps a later split into
services possible without forcing one now.

All data access runs **as the signed-in user** through `@supabase/ssr`, using
the publishable key and the user's JWT. The application has no service-role
key. Every read and write is therefore subject to Row Level Security.

## Request flow

1. `src/proxy.ts` (Next 16's replacement for `middleware.ts`) refreshes the
   Supabase session cookie and sends signed-out visitors to `/login`.
   This is a convenience layer, not the security boundary.
2. Pages under `/o/[orgId]/…` call `getOrganizationContext(orgId)`, which
   verifies the user's membership and returns their role, or responds 404.
3. Server Actions validate input with Zod, then call Supabase. The database
   decides whether the operation is allowed.
4. `cacheComponents` is on (Next 16 default). Pages that read cookies render
   inside `<Suspense>` boundaries; no user data is cached across requests.

## Data model

```
auth.users (Supabase)
  └─1:1─ profiles
  └─1:n─ organization_memberships ─n:1─ organizations
                                              ├─1:n─ organization_invitations
                                              ├─1:n─ contacts
                                              └─1:n─ audit_logs
```

- `organization_memberships` has `unique (organization_id, user_id)` and a
  `role` enum: `owner | admin | member | viewer`.
- Deleting an organization cascades to its memberships, invitations,
  contacts and audit logs. Deleting a user cascades their profile and
  memberships, and sets `created_by` / `actor_id` references to null.
- Every organization-owned table has `organization_id`, an index starting
  with it, and a trigger that forbids changing it.

## Security model

### Layer 1: table privileges

Supabase grants everything on new tables to `anon` and `authenticated` by
default. Each migration **revokes all** and grants back only what is needed,
column by column for updates:

- `anon` has no access to any table and cannot execute any function.
- `contacts`: `UPDATE (name, email, phone)` only. `organization_id` is not
  updatable at all, so a record can never be moved to another tenant.
- `organization_memberships`, `organization_invitations`, `audit_logs`:
  `SELECT` only. All writes go through audited functions.
- `organization_invitations.token_hash` is not selectable by anyone.

### Layer 2: Row Level Security

RLS is enabled on every table. Policies call two helpers:

```sql
private.is_member(org_id)          -- is auth.uid() a member of org_id?
private.has_role(org_id, roles[])  -- …with one of these roles?
```

They are `SECURITY DEFINER` so they can read `organization_memberships`
without triggering that table's own policy. A policy on memberships that
queried memberships would recurse forever. They are safe because:

- they only answer questions about the **calling** user (`auth.uid()`);
- `search_path = ''` with fully qualified names, so they can't be hijacked;
- they live in the `private` schema, which the Supabase Data API does not expose;
- `EXECUTE` is granted only to `authenticated`.

Policies wrap calls as `(select private.has_role(...))` so PostgreSQL
evaluates them once per statement rather than once per row.

| Table | Read | Write |
| --- | --- | --- |
| organizations | members | owners (update settings) |
| organization_memberships | members | via functions only |
| organization_invitations | owners, admins | via functions only |
| contacts | members | owners, admins, members |
| audit_logs | owners, admins | nobody (functions and triggers only) |
| profiles | yourself | yourself (display name) |

### Layer 3: privileged operations as audited functions

| Function | Rules enforced inside |
| --- | --- |
| `create_organization` | Creates the organization and the owner membership in one transaction; at most 20 owned organizations per user |
| `change_member_role` | Never your own role. Owners can set any role. Admins can only move people between member and viewer |
| `remove_member` | Owners can remove anyone. Admins can remove members and viewers. Anyone can leave. The last owner can't leave |
| `create_invitation` | Owners and admins only. Never grants `owner`. Admins can only invite members and viewers. Generates the token |
| `accept_invitation` | Locks the row, then checks it is pending, unexpired, not revoked and addressed to the caller's **verified** email from `auth.users`. Creates the membership and marks the invitation used atomically |
| `get_organization_members` | Returns names and emails only to members of that organization |

Each one is `SECURITY DEFINER`, uses `search_path = ''`, calls `auth.uid()`
itself, and ignores any user ID a client might send.

### Invitations

- The token is 32 bytes from `gen_random_bytes` (256 bits), shown once as 64
  hex characters in a link. Only `sha256(token)` is stored.
- Expiry is 7 days, the token is single-use, and the invitation can be revoked.
  A new invitation to the same email revokes the previous one.
- The invite page sets `referrer: no-referrer` so the token doesn't leak to other sites.
- No email service is needed. The inviter copies the link and sends it however they like.

### Audit log

Written by triggers and functions only: organization created or updated,
membership role changed, removed or left, invitation created, revoked or
accepted, contact created, updated or deleted. Metadata holds field names and
roles, never values, tokens or email addresses.

### Application layer

- Identity on the server comes from `supabase.auth.getClaims()`, which
  verifies the JWT, and never from `getSession()`.
- Post-login redirects accept only same-site relative paths (`safeNextPath`).
- Database error messages are shown only if they are on an allowlist of our
  own messages. Everything else becomes a generic message.
- Sign-up and password reset give the same response whether or not the
  account exists.
- Role-based UI hiding (`src/lib/permissions.ts`) is purely cosmetic.

## Conventions for future modules

1. New table: `organization_id uuid not null references organizations on delete cascade`, an index starting with it, the `updated_at` and organization-pinning triggers, `revoke all` plus explicit grants, RLS policies using `is_member` and `has_role`, and an audit trigger.
2. Money: `bigint` minor units plus `currency_code char(3)`. Never float.
3. Add isolation tests to `supabase/tests/security_tests.sql` for every new table.
4. Multi-step writes that must be atomic go in a `SECURITY DEFINER` function that re-checks authorization.

## Known limitations

- `src/lib/database.types.ts` is hand-written to match the migrations.
  Regenerate it with `supabase gen types typescript` when a CLI is available.
- Ownership transfer is done by an owner promoting someone to owner. There is no dedicated "transfer" flow yet.
- Rate limiting relies on Supabase Auth's built-in limits. There is no extra app-level limiter yet.
- Supabase's built-in email sender is rate-limited and meant for testing.
