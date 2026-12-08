-- =============================================================================
-- Meridian M0 — 02: Profiles, organizations, memberships, audit log
--
-- Security model in one paragraph:
--   * Every table has Row Level Security enabled. No policy = no access.
--   * Table privileges are revoked from anon/authenticated and granted back
--     explicitly, column by column where updates are allowed.
--   * Membership checks go through SECURITY DEFINER helpers in the private
--     schema. They bypass RLS on organization_memberships, which is what
--     prevents the classic "policy on memberships queries memberships"
--     infinite recursion. They only ever answer a yes/no question about the
--     *calling* user (auth.uid()), so they cannot be used to probe other users.
--   * Multi-row or privilege-changing writes (creating an organization,
--     changing roles, removing members) happen only through SECURITY DEFINER
--     RPC functions that re-check authorization themselves. Clients have no
--     direct INSERT/UPDATE/DELETE on memberships.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- profiles: one row per auth user, created automatically on sign-up.
-- -----------------------------------------------------------------------------
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text check (display_name is null or char_length(btrim(display_name)) between 1 and 100),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- organizations: the tenant.
-- -----------------------------------------------------------------------------
create table public.organizations (
  id            uuid primary key default gen_random_uuid(),
  name          text not null check (char_length(btrim(name)) between 1 and 120),
  currency_code text not null default 'EUR' check (currency_code ~ '^[A-Z]{3}$'),
  timezone      text not null default 'UTC' check (char_length(timezone) between 1 and 64),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create trigger organizations_set_updated_at
  before update on public.organizations
  for each row execute function private.set_updated_at();

-- Timezones must be real IANA names known to PostgreSQL. A CHECK constraint
-- cannot query a catalog view, so validate in a trigger.
create function private.validate_organization()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.timezone) then
    raise exception 'invalid timezone: %', new.timezone using errcode = '22023';
  end if;
  new.name := btrim(new.name);
  return new;
end;
$$;

create trigger organizations_validate
  before insert or update of name, timezone on public.organizations
  for each row execute function private.validate_organization();

-- -----------------------------------------------------------------------------
-- organization_memberships: which user belongs to which organization, and how.
-- -----------------------------------------------------------------------------
create table public.organization_memberships (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id         uuid not null references auth.users (id) on delete cascade,
  role            public.org_role not null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint organization_memberships_unique unique (organization_id, user_id)
);

-- The unique constraint already indexes (organization_id, user_id).
-- This one serves "which organizations am I in?".
create index organization_memberships_user_id_idx
  on public.organization_memberships (user_id);

create trigger organization_memberships_set_updated_at
  before update on public.organization_memberships
  for each row execute function private.set_updated_at();

create trigger organization_memberships_pin_org
  before update on public.organization_memberships
  for each row execute function private.prevent_organization_change();

-- -----------------------------------------------------------------------------
-- audit_logs: append-only record of security-relevant actions.
-- Never store tokens, secrets or unnecessary personal data in metadata.
-- -----------------------------------------------------------------------------
create table public.audit_logs (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  actor_id        uuid references auth.users (id) on delete set null,
  action          text not null check (action ~ '^[a-z_]+\.[a-z_]+$'),
  entity_type     text not null check (char_length(entity_type) between 1 and 64),
  entity_id       uuid,
  metadata        jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at      timestamptz not null default now()
);

create index audit_logs_org_created_idx
  on public.audit_logs (organization_id, created_at desc);

-- Internal writer. Not callable by clients (no EXECUTE grant). Called from
-- other SECURITY DEFINER functions and triggers.
create function private.write_audit(
  p_organization_id uuid,
  p_action text,
  p_entity_type text,
  p_entity_id uuid,
  p_metadata jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.audit_logs (organization_id, actor_id, action, entity_type, entity_id, metadata)
  values (p_organization_id, auth.uid(), p_action, p_entity_type, p_entity_id, coalesce(p_metadata, '{}'::jsonb));
end;
$$;

-- -----------------------------------------------------------------------------
-- Authorization helpers used by RLS policies.
--
-- SECURITY DEFINER so they can read organization_memberships without
-- triggering its own RLS policy (avoids recursion). STABLE so PostgreSQL can
-- cache the result within a statement. search_path is pinned to '' and every
-- object is schema-qualified, so a malicious search_path cannot hijack them.
-- -----------------------------------------------------------------------------
create function private.is_member(p_organization_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.organization_memberships m
    where m.organization_id = p_organization_id
      and m.user_id = (select auth.uid())
  );
$$;

create function private.has_role(p_organization_id uuid, p_roles public.org_role[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.organization_memberships m
    where m.organization_id = p_organization_id
      and m.user_id = (select auth.uid())
      and m.role = any (p_roles)
  );
$$;

create function private.current_role_in(p_organization_id uuid)
returns public.org_role
language sql
stable
security definer
set search_path = ''
as $$
  select m.role
  from public.organization_memberships m
  where m.organization_id = p_organization_id
    and m.user_id = (select auth.uid());
$$;

grant execute on function private.is_member(uuid) to authenticated;
grant execute on function private.has_role(uuid, public.org_role[]) to authenticated;
grant execute on function private.current_role_in(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- Create a profile automatically when a user signs up.
-- -----------------------------------------------------------------------------
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := nullif(btrim(new.raw_user_meta_data ->> 'display_name'), '');
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(v_name, 100))
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- -----------------------------------------------------------------------------
-- Privileges: start from nothing, grant back exactly what is needed.
-- -----------------------------------------------------------------------------
revoke all on table public.profiles, public.organizations,
  public.organization_memberships, public.audit_logs
  from anon, authenticated;

grant select on table public.profiles to authenticated;
grant update (display_name) on table public.profiles to authenticated;

grant select on table public.organizations to authenticated;
grant update (name, currency_code, timezone) on table public.organizations to authenticated;

grant select on table public.organization_memberships to authenticated;

grant select on table public.audit_logs to authenticated;

-- -----------------------------------------------------------------------------
-- Row Level Security
-- -----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.organization_memberships enable row level security;
alter table public.audit_logs enable row level security;

-- profiles: you can see and edit only your own profile. Co-member names are
-- exposed through get_organization_members(), which checks membership.
create policy profiles_select_own on public.profiles
  for select to authenticated
  using (id = (select auth.uid()));

create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- organizations: members can read; only owners can change settings.
-- Creation goes through create_organization(); there is no INSERT policy.
create policy organizations_select_member on public.organizations
  for select to authenticated
  using ((select private.is_member(id)));

create policy organizations_update_owner on public.organizations
  for update to authenticated
  using ((select private.has_role(id, array['owner']::public.org_role[])))
  with check ((select private.has_role(id, array['owner']::public.org_role[])));

-- memberships: members can see who else is in their organization.
-- All writes go through RPCs below.
create policy memberships_select_member on public.organization_memberships
  for select to authenticated
  using ((select private.is_member(organization_id)));

-- audit logs: owners and admins can read their organization's log.
-- Nobody can insert, update or delete through the API.
create policy audit_logs_select_admin on public.audit_logs
  for select to authenticated
  using ((select private.has_role(organization_id, array['owner', 'admin']::public.org_role[])));

-- Audit organization settings changes (field names only, not values).
create function private.audit_organization_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_changed text[] := array[]::text[];
begin
  if new.name is distinct from old.name then v_changed := v_changed || 'name'; end if;
  if new.currency_code is distinct from old.currency_code then v_changed := v_changed || 'currency_code'; end if;
  if new.timezone is distinct from old.timezone then v_changed := v_changed || 'timezone'; end if;
  if cardinality(v_changed) > 0 then
    perform private.write_audit(new.id, 'organization.updated', 'organization', new.id,
      jsonb_build_object('fields', to_jsonb(v_changed)));
  end if;
  return new;
end;
$$;

create trigger organizations_audit_update
  after update on public.organizations
  for each row execute function private.audit_organization_update();

-- =============================================================================
-- RPCs (callable via supabase.rpc). Each re-checks authorization itself.
-- =============================================================================

-- Create an organization and the caller's owner membership atomically.
create function public.create_organization(
  p_name text,
  p_currency_code text default 'EUR',
  p_timezone text default 'UTC'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_org_id uuid;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;

  -- Basic abuse guard: cap organizations a single user can own.
  if (select count(*) from public.organization_memberships
      where user_id = v_uid and role = 'owner') >= 20 then
    raise exception 'organization limit reached' using errcode = '54000';
  end if;

  insert into public.organizations (name, currency_code, timezone)
  values (p_name, upper(btrim(p_currency_code)), btrim(p_timezone))
  returning id into v_org_id;

  insert into public.organization_memberships (organization_id, user_id, role)
  values (v_org_id, v_uid, 'owner');

  perform private.write_audit(v_org_id, 'organization.created', 'organization', v_org_id);

  return v_org_id;
end;
$$;

-- List an organization's members with display names and emails.
-- Only members of that organization get rows back.
create function public.get_organization_members(p_organization_id uuid)
returns table (
  membership_id uuid,
  user_id uuid,
  role public.org_role,
  display_name text,
  email text,
  joined_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select m.id, m.user_id, m.role, p.display_name, u.email::text, m.created_at
  from public.organization_memberships m
  join auth.users u on u.id = m.user_id
  left join public.profiles p on p.id = m.user_id
  where m.organization_id = p_organization_id
    and private.is_member(p_organization_id)
  order by m.created_at;
$$;

-- Change another member's role.
--   * Nobody can change their own role (prevents self-elevation).
--   * Owners can set any role on others.
--   * Admins can only move people between member and viewer.
--   * An organization always keeps at least one owner.
create function public.change_member_role(p_membership_id uuid, p_role public.org_role)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_target public.organization_memberships%rowtype;
  v_caller_role public.org_role;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;

  select * into v_target
  from public.organization_memberships
  where id = p_membership_id
  for update;

  if not found then
    raise exception 'membership not found' using errcode = 'P0002';
  end if;

  select role into v_caller_role
  from public.organization_memberships
  where organization_id = v_target.organization_id and user_id = v_uid;

  if v_caller_role is null then
    -- Same message as "not found" so non-members learn nothing.
    raise exception 'membership not found' using errcode = 'P0002';
  end if;

  if v_target.user_id = v_uid then
    raise exception 'you cannot change your own role' using errcode = '42501';
  end if;

  if v_caller_role = 'owner' then
    null; -- owners may set any role on other members
  elsif v_caller_role = 'admin'
        and v_target.role in ('member', 'viewer')
        and p_role in ('member', 'viewer') then
    null;
  else
    raise exception 'insufficient permissions' using errcode = '42501';
  end if;

  if v_target.role = p_role then
    return;
  end if;

  update public.organization_memberships
  set role = p_role
  where id = p_membership_id;

  perform private.write_audit(v_target.organization_id, 'membership.role_changed', 'membership',
    v_target.id, jsonb_build_object('from', v_target.role, 'to', p_role));
end;
$$;

-- Remove a member, or leave an organization (remove yourself).
--   * Owners can remove anyone else.
--   * Admins can remove members and viewers.
--   * Anyone can leave, except the last owner.
create function public.remove_member(p_membership_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_target public.organization_memberships%rowtype;
  v_caller_role public.org_role;
  v_owner_count int;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;

  select * into v_target
  from public.organization_memberships
  where id = p_membership_id
  for update;

  if not found then
    raise exception 'membership not found' using errcode = 'P0002';
  end if;

  select role into v_caller_role
  from public.organization_memberships
  where organization_id = v_target.organization_id and user_id = v_uid;

  if v_caller_role is null then
    raise exception 'membership not found' using errcode = 'P0002';
  end if;

  if v_target.user_id <> v_uid then
    if not (v_caller_role = 'owner'
            or (v_caller_role = 'admin' and v_target.role in ('member', 'viewer'))) then
      raise exception 'insufficient permissions' using errcode = '42501';
    end if;
  end if;

  if v_target.role = 'owner' then
    -- Lock all owner rows so two owners cannot leave concurrently.
    perform 1 from public.organization_memberships
    where organization_id = v_target.organization_id and role = 'owner'
    for update;

    select count(*) into v_owner_count
    from public.organization_memberships
    where organization_id = v_target.organization_id and role = 'owner';

    if v_owner_count <= 1 then
      raise exception 'an organization must keep at least one owner' using errcode = '42501';
    end if;
  end if;

  delete from public.organization_memberships where id = p_membership_id;

  perform private.write_audit(v_target.organization_id,
    case when v_target.user_id = v_uid then 'membership.left' else 'membership.removed' end,
    'membership', v_target.id, jsonb_build_object('role', v_target.role));
end;
$$;

grant execute on function public.create_organization(text, text, text) to authenticated;
grant execute on function public.get_organization_members(uuid) to authenticated;
grant execute on function public.change_member_role(uuid, public.org_role) to authenticated;
grant execute on function public.remove_member(uuid) to authenticated;

-- Supabase's default privileges grant EXECUTE on new functions to anon as well.
-- Every function above rejects anonymous callers, but remove the grant anyway.
revoke execute on all functions in schema public from public, anon;
revoke execute on all functions in schema private from public, anon;
grant execute on function public.create_organization(text, text, text) to authenticated;
grant execute on function public.get_organization_members(uuid) to authenticated;
grant execute on function public.change_member_role(uuid, public.org_role) to authenticated;
grant execute on function public.remove_member(uuid) to authenticated;
