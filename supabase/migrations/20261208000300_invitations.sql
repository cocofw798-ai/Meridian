-- =============================================================================
-- Meridian M0 — 03: Invitations
--
-- Flow:
--   1. An owner/admin calls create_invitation(). The database generates a
--      32-byte random token, stores only its SHA-256 hash, and returns the
--      plaintext token exactly once. The app turns it into a link.
--   2. The invitee signs in (with a verified email) and opens the link.
--   3. accept_invitation() hashes the token, locks the matching row, checks it
--      is pending, unexpired and addressed to the caller's verified email,
--      then creates the membership and marks the invitation used — all in one
--      transaction.
--
-- No service-role key is involved at any point.
-- =============================================================================

create table public.organization_invitations (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  invited_email   text not null
                  check (invited_email = lower(btrim(invited_email))
                         and char_length(invited_email) <= 254
                         and invited_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  -- Ownership is never granted by invitation; it requires an explicit role
  -- change by an existing owner.
  role            public.org_role not null check (role <> 'owner'),
  token_hash      bytea not null unique check (octet_length(token_hash) = 32),
  expires_at      timestamptz not null,
  accepted_at     timestamptz,
  accepted_by     uuid references auth.users (id) on delete set null,
  revoked_at      timestamptz,
  created_by      uuid references auth.users (id) on delete set null,
  created_at      timestamptz not null default now(),
  constraint organization_invitations_single_outcome
    check (not (accepted_at is not null and revoked_at is not null)),
  constraint organization_invitations_accepted_by
    check ((accepted_at is null) = (accepted_by is null))
);

create index organization_invitations_org_idx
  on public.organization_invitations (organization_id, created_at desc);

-- At most one open invitation per email per organization.
create unique index organization_invitations_one_pending
  on public.organization_invitations (organization_id, invited_email)
  where accepted_at is null and revoked_at is null;

create trigger organization_invitations_pin_org
  before update on public.organization_invitations
  for each row execute function private.prevent_organization_change();

-- -----------------------------------------------------------------------------
-- Privileges and RLS. Owners/admins can list invitations, but never the
-- token hash column. All writes go through the functions below.
-- -----------------------------------------------------------------------------
revoke all on table public.organization_invitations from anon, authenticated;

grant select (id, organization_id, invited_email, role, expires_at, accepted_at,
              accepted_by, revoked_at, created_by, created_at)
  on table public.organization_invitations to authenticated;

alter table public.organization_invitations enable row level security;

create policy invitations_select_admin on public.organization_invitations
  for select to authenticated
  using ((select private.has_role(organization_id, array['owner', 'admin']::public.org_role[])));

-- -----------------------------------------------------------------------------
-- Helpers
-- -----------------------------------------------------------------------------
create function private.hash_invitation_token(p_token text)
returns bytea
language sql
immutable
set search_path = ''
as $$
  select extensions.digest(convert_to(p_token, 'UTF8'), 'sha256');
$$;

-- -----------------------------------------------------------------------------
-- create_invitation: returns the plaintext token once. It is never stored.
-- -----------------------------------------------------------------------------
create function public.create_invitation(
  p_organization_id uuid,
  p_email text,
  p_role public.org_role
)
returns table (invitation_id uuid, token text, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_caller_role public.org_role;
  v_email text := lower(btrim(p_email));
  v_token text;
  v_id uuid;
  v_expires timestamptz := now() + interval '7 days';
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;

  v_caller_role := private.current_role_in(p_organization_id);

  if v_caller_role is null or v_caller_role not in ('owner', 'admin') then
    raise exception 'insufficient permissions' using errcode = '42501';
  end if;

  if p_role = 'owner' then
    raise exception 'ownership cannot be granted by invitation' using errcode = '42501';
  end if;

  if v_caller_role = 'admin' and p_role not in ('member', 'viewer') then
    raise exception 'admins can only invite members and viewers' using errcode = '42501';
  end if;

  if exists (
    select 1
    from public.organization_memberships m
    join auth.users u on u.id = m.user_id
    where m.organization_id = p_organization_id
      and lower(u.email) = v_email
  ) then
    raise exception 'this person is already a member' using errcode = '23505';
  end if;

  -- Replace any earlier open invitation for the same address.
  update public.organization_invitations i
  set revoked_at = now()
  where i.organization_id = p_organization_id
    and i.invited_email = v_email
    and i.accepted_at is null
    and i.revoked_at is null;

  -- 32 random bytes = 256 bits of entropy, encoded as 64 hex characters.
  v_token := encode(extensions.gen_random_bytes(32), 'hex');

  insert into public.organization_invitations
    (organization_id, invited_email, role, token_hash, expires_at, created_by)
  values
    (p_organization_id, v_email, p_role, private.hash_invitation_token(v_token), v_expires, v_uid)
  returning id into v_id;

  -- The audit entry records the role, not the email or token.
  perform private.write_audit(p_organization_id, 'invitation.created', 'invitation', v_id,
    jsonb_build_object('role', p_role));

  return query select v_id, v_token, v_expires;
end;
$$;

-- -----------------------------------------------------------------------------
-- revoke_invitation
-- -----------------------------------------------------------------------------
create function public.revoke_invitation(p_invitation_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_inv public.organization_invitations%rowtype;
  v_caller_role public.org_role;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;

  select * into v_inv from public.organization_invitations where id = p_invitation_id for update;

  if not found then
    raise exception 'invitation not found' using errcode = 'P0002';
  end if;

  v_caller_role := private.current_role_in(v_inv.organization_id);

  if v_caller_role is null then
    raise exception 'invitation not found' using errcode = 'P0002';
  end if;

  if not (v_caller_role = 'owner' or (v_caller_role = 'admin' and v_inv.role in ('member', 'viewer'))) then
    raise exception 'insufficient permissions' using errcode = '42501';
  end if;

  if v_inv.accepted_at is not null or v_inv.revoked_at is not null then
    return;
  end if;

  update public.organization_invitations set revoked_at = now() where id = p_invitation_id;

  perform private.write_audit(v_inv.organization_id, 'invitation.revoked', 'invitation', v_inv.id);
end;
$$;

-- -----------------------------------------------------------------------------
-- get_invitation: lets a signed-in token holder see what they are accepting.
-- Reveals only the organization name, role, expiry, status and whether the
-- invitation matches their own verified email.
-- -----------------------------------------------------------------------------
create function public.get_invitation(p_token text)
returns table (
  organization_name text,
  role public.org_role,
  expires_at timestamptz,
  status text,
  email_matches boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_user_email text;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;

  select lower(u.email) into v_user_email
  from auth.users u
  where u.id = v_uid and u.email_confirmed_at is not null;

  return query
  select o.name,
         i.role,
         i.expires_at,
         case
           when i.accepted_at is not null then 'accepted'
           when i.revoked_at is not null then 'revoked'
           when i.expires_at <= now() then 'expired'
           else 'pending'
         end,
         coalesce(i.invited_email = v_user_email, false)
  from public.organization_invitations i
  join public.organizations o on o.id = i.organization_id
  where i.token_hash = private.hash_invitation_token(p_token);
end;
$$;

-- -----------------------------------------------------------------------------
-- accept_invitation: atomic validate + join + mark used.
-- -----------------------------------------------------------------------------
create function public.accept_invitation(p_token text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_user_email text;
  v_inv public.organization_invitations%rowtype;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;

  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then
    raise exception 'invalid invitation' using errcode = '22023';
  end if;

  -- Read the email from auth.users (not the JWT) so we always use the
  -- current, verified address.
  select lower(u.email) into v_user_email
  from auth.users u
  where u.id = v_uid and u.email_confirmed_at is not null;

  if v_user_email is null then
    raise exception 'verify your email address before accepting invitations' using errcode = '42501';
  end if;

  -- Lock the row: two concurrent accepts serialize here, and the second one
  -- sees accepted_at already set.
  select * into v_inv
  from public.organization_invitations
  where token_hash = private.hash_invitation_token(p_token)
  for update;

  if not found then
    raise exception 'invalid invitation' using errcode = '22023';
  end if;

  if v_inv.accepted_at is not null then
    raise exception 'invitation has already been used' using errcode = '22023';
  end if;

  if v_inv.revoked_at is not null then
    raise exception 'invitation has been revoked' using errcode = '22023';
  end if;

  if v_inv.expires_at <= now() then
    raise exception 'invitation has expired' using errcode = '22023';
  end if;

  if v_inv.invited_email <> v_user_email then
    raise exception 'this invitation was sent to a different email address' using errcode = '42501';
  end if;

  if exists (select 1 from public.organization_memberships
             where organization_id = v_inv.organization_id and user_id = v_uid) then
    raise exception 'you are already a member of this organization' using errcode = '23505';
  end if;

  insert into public.organization_memberships (organization_id, user_id, role)
  values (v_inv.organization_id, v_uid, v_inv.role);

  update public.organization_invitations
  set accepted_at = now(), accepted_by = v_uid
  where id = v_inv.id;

  perform private.write_audit(v_inv.organization_id, 'invitation.accepted', 'invitation', v_inv.id,
    jsonb_build_object('role', v_inv.role));

  return v_inv.organization_id;
end;
$$;

revoke execute on all functions in schema public from public, anon;
revoke execute on all functions in schema private from public, anon;
grant execute on function public.create_invitation(uuid, text, public.org_role) to authenticated;
grant execute on function public.revoke_invitation(uuid) to authenticated;
grant execute on function public.get_invitation(text) to authenticated;
grant execute on function public.accept_invitation(text) to authenticated;
