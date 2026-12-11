-- =============================================================================
-- 2-step login
--
-- Someone who turns on 2-step login is listed in private.two_step_users.
-- From then on the database only shows them their businesses once they have
-- typed the code from their authenticator app (a session at "aal2"). A stolen
-- password alone is not enough, even when talking to the API directly: every
-- business table checks membership through is_member / has_role, and both
-- now include this check.
--
-- Only an aal2 session can turn it on or off. If someone loses their phone,
-- the operator removes the factor in Supabase (Authentication > Users) and
-- deletes their row here.
-- =============================================================================

create table private.two_step_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  since   timestamptz not null default now()
);

alter table private.two_step_users enable row level security;
revoke all on table private.two_step_users from public, anon, authenticated;

-- True when this session may see business data: 2-step login is off for the
-- person, or the session passed the second step.
create function private.two_step_ok()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
      or not exists (select 1 from private.two_step_users t where t.user_id = (select auth.uid()));
$$;

revoke all on function private.two_step_ok() from public;
grant execute on function private.two_step_ok() to anon, authenticated;

create or replace function private.is_member(p_organization_id uuid)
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
  ) and (select private.two_step_ok());
$$;

create or replace function private.has_role(p_organization_id uuid, p_roles public.org_role[])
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
  ) and (select private.two_step_ok());
$$;

create or replace function private.current_role_in(p_organization_id uuid)
returns public.org_role
language sql
stable
security definer
set search_path = ''
as $$
  select m.role
  from public.organization_memberships m
  where m.organization_id = p_organization_id
    and m.user_id = (select auth.uid())
    and (select private.two_step_ok());
$$;

-- Is 2-step login on for me?
create function public.two_step_enabled()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from private.two_step_users where user_id = (select auth.uid()));
$$;

create function public.turn_on_two_step()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'sign in first';
  end if;
  if coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' then
    raise exception 'type the code from your app first';
  end if;
  insert into private.two_step_users (user_id) values (auth.uid()) on conflict do nothing;
end;
$$;

create function public.turn_off_two_step()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'sign in first';
  end if;
  if coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' then
    raise exception 'type the code from your app first';
  end if;
  delete from private.two_step_users where user_id = auth.uid();
end;
$$;

revoke all on function public.two_step_enabled() from public, anon;
revoke all on function public.turn_on_two_step() from public, anon;
revoke all on function public.turn_off_two_step() from public, anon;
grant execute on function public.two_step_enabled() to authenticated;
grant execute on function public.turn_on_two_step() to authenticated;
grant execute on function public.turn_off_two_step() to authenticated;

-- Inviting people and changing or removing team members also need the second
-- step, so a stolen password can't be used to let someone else in.
create function private.require_two_step()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.two_step_ok() then
    raise exception 'finish 2-step login first' using errcode = '42501';
  end if;
  return coalesce(new, old);
end;
$$;

create trigger organization_invitations_two_step
  before insert on public.organization_invitations
  for each row execute function private.require_two_step();

create trigger organization_memberships_two_step
  before update or delete on public.organization_memberships
  for each row execute function private.require_two_step();
