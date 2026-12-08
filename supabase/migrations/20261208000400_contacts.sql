-- =============================================================================
-- Meridian M0 — 04: Contacts
--
-- The first business-owned resource, and the template every future
-- organization-owned table (leads, quotes, jobs, invoices...) should follow:
--
--   1. organization_id uuid not null references organizations on delete cascade
--   2. an index that starts with organization_id
--   3. updated_at trigger + organization pinning trigger
--   4. revoke all, then grant SELECT / INSERT(cols) / UPDATE(cols without
--      organization_id) / DELETE to authenticated
--   5. RLS: read = is_member, write = has_role(owner, admin, member)
--   6. audit trigger recording field names, not personal data
--
-- Money columns in future tables: bigint amounts in minor units (cents)
-- plus a currency_code char(3). Never float/real/double precision.
-- =============================================================================

create table public.contacts (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name            text not null check (char_length(btrim(name)) between 1 and 200),
  email           text check (email is null
                              or (char_length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  phone           text check (phone is null or (char_length(phone) <= 40 and phone ~ '^[0-9+()./ -]+$')),
  created_by      uuid references auth.users (id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index contacts_org_name_idx on public.contacts (organization_id, name);

create trigger contacts_set_updated_at
  before update on public.contacts
  for each row execute function private.set_updated_at();

create trigger contacts_pin_org
  before update on public.contacts
  for each row execute function private.prevent_organization_change();

-- created_by is always the real caller, whatever the client sent.
create function private.contacts_set_created_by()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.created_by := auth.uid();
  return new;
end;
$$;

create trigger contacts_set_created_by
  before insert on public.contacts
  for each row execute function private.contacts_set_created_by();

-- -----------------------------------------------------------------------------
-- Privileges: organization_id can be set on insert but never updated.
-- -----------------------------------------------------------------------------
revoke all on table public.contacts from anon, authenticated;
grant select, delete on table public.contacts to authenticated;
grant insert (organization_id, name, email, phone) on table public.contacts to authenticated;
grant update (name, email, phone) on table public.contacts to authenticated;

alter table public.contacts enable row level security;

create policy contacts_select_member on public.contacts
  for select to authenticated
  using ((select private.is_member(organization_id)));

create policy contacts_insert_writer on public.contacts
  for insert to authenticated
  with check ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])));

create policy contacts_update_writer on public.contacts
  for update to authenticated
  using ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])))
  with check ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])));

create policy contacts_delete_writer on public.contacts
  for delete to authenticated
  using ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])));

-- -----------------------------------------------------------------------------
-- Audit: record what happened and which fields changed, never the values.
-- -----------------------------------------------------------------------------
create function private.audit_contacts()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_changed text[] := array[]::text[];
begin
  if tg_op = 'INSERT' then
    perform private.write_audit(new.organization_id, 'contact.created', 'contact', new.id);
    return new;
  elsif tg_op = 'UPDATE' then
    if new.name is distinct from old.name then v_changed := v_changed || 'name'; end if;
    if new.email is distinct from old.email then v_changed := v_changed || 'email'; end if;
    if new.phone is distinct from old.phone then v_changed := v_changed || 'phone'; end if;
    if cardinality(v_changed) > 0 then
      perform private.write_audit(new.organization_id, 'contact.updated', 'contact', new.id,
        jsonb_build_object('fields', to_jsonb(v_changed)));
    end if;
    return new;
  else
    -- Skip when the whole organization is being deleted (cascade): there is
    -- no organization left to attach the log entry to.
    if exists (select 1 from public.organizations where id = old.organization_id) then
      perform private.write_audit(old.organization_id, 'contact.deleted', 'contact', old.id);
    end if;
    return old;
  end if;
end;
$$;

create trigger contacts_audit
  after insert or update or delete on public.contacts
  for each row execute function private.audit_contacts();

revoke execute on all functions in schema public from public, anon;
revoke execute on all functions in schema private from public, anon;
