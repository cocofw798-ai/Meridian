-- =============================================================================
-- Meridian M0 — 01: Foundation
--
-- Extensions, the private schema for security helpers, shared enum types and
-- generic trigger functions used by every later migration.
-- =============================================================================

-- pgcrypto supplies gen_random_bytes() and digest() for invitation tokens.
-- On Supabase it already lives in the "extensions" schema.
create extension if not exists pgcrypto with schema extensions;

-- -----------------------------------------------------------------------------
-- Private schema
--
-- Holds helper functions used by RLS policies and RPCs. It is NOT exposed
-- through the Supabase Data API (only "public" is), so these functions cannot
-- be called directly over HTTP. RLS policies still need USAGE on the schema
-- because policies run with the privileges of the querying role.
-- -----------------------------------------------------------------------------
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- Functions are executable by PUBLIC by default in PostgreSQL. Turn that off
-- for everything we create from now on, and grant execute explicitly.
alter default privileges in schema private revoke execute on functions from public;
alter default privileges in schema public revoke execute on functions from public;

-- -----------------------------------------------------------------------------
-- Roles within an organization, ordered from most to least privileged.
-- -----------------------------------------------------------------------------
create type public.org_role as enum ('owner', 'admin', 'member', 'viewer');

-- -----------------------------------------------------------------------------
-- updated_at maintenance
-- -----------------------------------------------------------------------------
create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Tenant pinning: an organization-owned row can never move to another
-- organization. Column grants already prevent clients from updating
-- organization_id; this trigger is defence in depth that also covers
-- privileged code paths.
-- -----------------------------------------------------------------------------
create function private.prevent_organization_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.organization_id is distinct from old.organization_id then
    raise exception 'organization_id cannot be changed'
      using errcode = '42501';
  end if;
  return new;
end;
$$;
