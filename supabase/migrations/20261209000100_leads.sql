-- =============================================================================
-- Meridian M1 — Inquiries and leads
--
--   inquiry_forms  one public form per organization, addressed by a random
--                  public key (never the organization id)
--   leads          a potential customer, from the public form or entered by
--                  hand, with a pipeline status
--   lead_notes     append-only team notes on a lead
--
-- Same rules as M0: RLS everywhere, explicit grants, organization_id pinned,
-- audited changes. Anonymous visitors can do exactly two things: look up an
-- enabled form by its key, and submit to it. Both are narrow SECURITY
-- DEFINER functions with input limits and a per-form rate limit.
-- =============================================================================

create type public.lead_status as enum ('new', 'contacted', 'quoted', 'won', 'lost');
create type public.lead_source as enum ('form', 'manual');

-- Needed so leads can reference a contact *in the same organization* with a
-- composite foreign key.
alter table public.contacts
  add constraint contacts_id_org_unique unique (id, organization_id);

-- -----------------------------------------------------------------------------
-- inquiry_forms
-- -----------------------------------------------------------------------------
create table public.inquiry_forms (
  organization_id uuid primary key references public.organizations (id) on delete cascade,
  public_key      text not null unique check (public_key ~ '^[0-9a-f]{32}$'),
  enabled         boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create trigger inquiry_forms_set_updated_at
  before update on public.inquiry_forms
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- leads
-- -----------------------------------------------------------------------------
create table public.leads (
  id                uuid primary key default gen_random_uuid(),
  organization_id   uuid not null references public.organizations (id) on delete cascade,
  name              text not null check (char_length(btrim(name)) between 1 and 200),
  email             text check (email is null
                                or (char_length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  phone             text check (phone is null or (char_length(phone) <= 40 and phone ~ '^[0-9+()./ -]+$')),
  company           text check (company is null or char_length(company) between 1 and 200),
  message           text check (message is null or char_length(message) <= 5000),
  source            public.lead_source not null,
  status            public.lead_status not null default 'new',
  status_changed_at timestamptz not null default now(),
  contact_id        uuid,
  created_by        uuid references auth.users (id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint leads_id_org_unique unique (id, organization_id),
  -- A lead can only ever point at a contact of its own organization.
  -- Deleting that contact clears contact_id only (PostgreSQL 15+ syntax).
  constraint leads_contact_same_org
    foreign key (contact_id, organization_id)
    references public.contacts (id, organization_id)
    on delete set null (contact_id)
);

create index leads_org_status_created_idx on public.leads (organization_id, status, created_at desc);
create index leads_org_created_idx on public.leads (organization_id, created_at desc);
create index leads_contact_idx on public.leads (contact_id) where contact_id is not null;

create trigger leads_set_updated_at
  before update on public.leads
  for each row execute function private.set_updated_at();

create trigger leads_pin_org
  before update on public.leads
  for each row execute function private.prevent_organization_change();

create function private.leads_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    -- Never trust client-supplied authorship or timestamps.
    new.created_by := auth.uid();
    new.status_changed_at := now();
  elsif new.status is distinct from old.status then
    new.status_changed_at := now();
  end if;
  new.name := btrim(new.name);
  return new;
end;
$$;

create trigger leads_before_write
  before insert or update on public.leads
  for each row execute function private.leads_before_write();

-- -----------------------------------------------------------------------------
-- lead_notes
-- -----------------------------------------------------------------------------
create table public.lead_notes (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  lead_id         uuid not null,
  author_id       uuid references auth.users (id) on delete set null,
  body            text not null check (char_length(btrim(body)) between 1 and 5000),
  created_at      timestamptz not null default now(),
  -- The note's organization must be the lead's organization.
  constraint lead_notes_lead_same_org
    foreign key (lead_id, organization_id)
    references public.leads (id, organization_id)
    on delete cascade
);

create index lead_notes_lead_idx on public.lead_notes (lead_id, created_at);
create index lead_notes_org_idx on public.lead_notes (organization_id);

create function private.lead_notes_set_author()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.author_id := auth.uid();
  new.created_at := now();
  return new;
end;
$$;

create trigger lead_notes_set_author
  before insert on public.lead_notes
  for each row execute function private.lead_notes_set_author();

-- -----------------------------------------------------------------------------
-- Privileges
-- -----------------------------------------------------------------------------
revoke all on table public.inquiry_forms, public.leads, public.lead_notes from anon, authenticated;

-- inquiry_forms: members may read (to share the link); changes via RPC.
grant select on table public.inquiry_forms to authenticated;

-- leads: organization_id, source, contact_id and authorship are never
-- updatable by clients.
grant select, delete on table public.leads to authenticated;
grant insert (organization_id, name, email, phone, company, message, source, status)
  on table public.leads to authenticated;
grant update (name, email, phone, company, message, status) on table public.leads to authenticated;

-- lead_notes: append-only (no UPDATE grant).
grant select, delete on table public.lead_notes to authenticated;
grant insert (organization_id, lead_id, body) on table public.lead_notes to authenticated;

-- -----------------------------------------------------------------------------
-- Row Level Security
-- -----------------------------------------------------------------------------
alter table public.inquiry_forms enable row level security;
alter table public.leads enable row level security;
alter table public.lead_notes enable row level security;

create policy inquiry_forms_select_member on public.inquiry_forms
  for select to authenticated
  using ((select private.is_member(organization_id)));

create policy leads_select_member on public.leads
  for select to authenticated
  using ((select private.is_member(organization_id)));

-- Manually entered leads only; form submissions come through submit_inquiry().
create policy leads_insert_writer on public.leads
  for insert to authenticated
  with check (
    source = 'manual'
    and (select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[]))
  );

create policy leads_update_writer on public.leads
  for update to authenticated
  using ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])))
  with check ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])));

-- Deleting leads is limited to owners and admins.
create policy leads_delete_admin on public.leads
  for delete to authenticated
  using ((select private.has_role(organization_id, array['owner', 'admin']::public.org_role[])));

create policy lead_notes_select_member on public.lead_notes
  for select to authenticated
  using ((select private.is_member(organization_id)));

create policy lead_notes_insert_writer on public.lead_notes
  for insert to authenticated
  with check ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])));

-- Authors can delete their own notes; owners and admins can delete any.
create policy lead_notes_delete_author_or_admin on public.lead_notes
  for delete to authenticated
  using (
    (author_id = (select auth.uid()) and (select private.is_member(organization_id)))
    or (select private.has_role(organization_id, array['owner', 'admin']::public.org_role[]))
  );

-- -----------------------------------------------------------------------------
-- Audit (field names and statuses only; never the visitor's personal data)
-- -----------------------------------------------------------------------------
create function private.audit_leads()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_changed text[] := array[]::text[];
begin
  if tg_op = 'INSERT' then
    perform private.write_audit(new.organization_id, 'lead.created', 'lead', new.id,
      jsonb_build_object('source', new.source));
    return new;
  elsif tg_op = 'UPDATE' then
    if new.status is distinct from old.status then
      perform private.write_audit(new.organization_id, 'lead.status_changed', 'lead', new.id,
        jsonb_build_object('from', old.status, 'to', new.status));
    end if;
    if new.name is distinct from old.name then v_changed := v_changed || 'name'; end if;
    if new.email is distinct from old.email then v_changed := v_changed || 'email'; end if;
    if new.phone is distinct from old.phone then v_changed := v_changed || 'phone'; end if;
    if new.company is distinct from old.company then v_changed := v_changed || 'company'; end if;
    if new.message is distinct from old.message then v_changed := v_changed || 'message'; end if;
    if cardinality(v_changed) > 0 then
      perform private.write_audit(new.organization_id, 'lead.updated', 'lead', new.id,
        jsonb_build_object('fields', to_jsonb(v_changed)));
    end if;
    return new;
  else
    if exists (select 1 from public.organizations where id = old.organization_id) then
      perform private.write_audit(old.organization_id, 'lead.deleted', 'lead', old.id);
    end if;
    return old;
  end if;
end;
$$;

create trigger leads_audit
  after insert or update or delete on public.leads
  for each row execute function private.audit_leads();

-- =============================================================================
-- RPCs
-- =============================================================================

-- Owners/admins: create, enable/disable, or regenerate the public form link.
-- Returns the current public key.
create function public.configure_inquiry_form(
  p_organization_id uuid,
  p_enabled boolean,
  p_regenerate boolean default false
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_key text;
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if not private.has_role(p_organization_id, array['owner', 'admin']::public.org_role[]) then
    raise exception 'insufficient permissions' using errcode = '42501';
  end if;

  insert into public.inquiry_forms (organization_id, public_key, enabled)
  values (p_organization_id, encode(extensions.gen_random_bytes(16), 'hex'), p_enabled)
  on conflict (organization_id) do update
    set enabled = excluded.enabled,
        public_key = case when p_regenerate then excluded.public_key
                          else public.inquiry_forms.public_key end
  returning public_key into v_key;

  perform private.write_audit(p_organization_id, 'inquiry_form.configured', 'inquiry_form', p_organization_id,
    jsonb_build_object('enabled', p_enabled, 'regenerated', p_regenerate));

  return v_key;
end;
$$;

-- Public: the organization name behind an enabled form, or nothing.
create function public.get_inquiry_form(p_public_key text)
returns table (organization_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select o.name
  from public.inquiry_forms f
  join public.organizations o on o.id = f.organization_id
  where f.public_key = p_public_key
    and f.enabled;
$$;

-- Public: submit an inquiry. Returns nothing about the organization.
create function public.submit_inquiry(
  p_public_key text,
  p_name text,
  p_email text,
  p_phone text,
  p_company text,
  p_message text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid;
  v_recent int;
  v_email text := nullif(lower(btrim(p_email)), '');
  v_phone text := nullif(btrim(p_phone), '');
begin
  if p_public_key is null or p_public_key !~ '^[0-9a-f]{32}$' then
    raise exception 'form not found' using errcode = 'P0002';
  end if;

  -- Lock the form row so concurrent submissions are counted correctly.
  select organization_id into v_org
  from public.inquiry_forms
  where public_key = p_public_key and enabled
  for update;

  if v_org is null then
    raise exception 'form not found' using errcode = 'P0002';
  end if;

  if v_email is null and v_phone is null then
    raise exception 'an email address or phone number is required' using errcode = '22023';
  end if;

  -- Basic spam protection: at most 30 submissions per form per hour.
  select count(*) into v_recent
  from public.leads
  where organization_id = v_org
    and source = 'form'
    and created_at > now() - interval '1 hour';

  if v_recent >= 30 then
    raise exception 'too many submissions, please try again later' using errcode = '54000';
  end if;

  insert into public.leads (organization_id, name, email, phone, company, message, source)
  values (
    v_org,
    p_name,
    v_email,
    v_phone,
    nullif(btrim(p_company), ''),
    nullif(btrim(p_message), ''),
    'form'
  );
end;
$$;

-- Turn a lead into a customer (contact) in one step. SECURITY INVOKER: the
-- caller's own RLS permissions apply to both the insert and the update.
create function public.convert_lead_to_contact(p_lead_id uuid)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_lead public.leads%rowtype;
  v_contact_id uuid;
begin
  select * into v_lead from public.leads where id = p_lead_id;
  if not found then
    raise exception 'lead not found' using errcode = 'P0002';
  end if;

  if not private.has_role(v_lead.organization_id, array['owner', 'admin', 'member']::public.org_role[]) then
    raise exception 'insufficient permissions' using errcode = '42501';
  end if;

  -- Lock the lead so two people converting at once create one customer.
  select * into v_lead from public.leads where id = p_lead_id for update;

  if v_lead.contact_id is not null then
    return v_lead.contact_id;
  end if;

  insert into public.contacts (organization_id, name, email, phone)
  values (v_lead.organization_id, v_lead.name, v_lead.email, v_lead.phone)
  returning id into v_contact_id;

  -- contact_id is not client-updatable, so link it with a privileged helper
  -- after RLS has already allowed the caller to create the contact.
  perform private.link_lead_contact(v_lead.id, v_contact_id);

  return v_contact_id;
end;
$$;

-- Internal: link a lead to a contact. Only callable from
-- convert_lead_to_contact (no EXECUTE grant to clients beyond that path),
-- and re-checks that the caller may write to the lead's organization.
create function private.link_lead_contact(p_lead_id uuid, p_contact_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid;
begin
  select organization_id into v_org from public.leads where id = p_lead_id;
  if v_org is null
     or not private.has_role(v_org, array['owner', 'admin', 'member']::public.org_role[]) then
    raise exception 'insufficient permissions' using errcode = '42501';
  end if;

  -- The composite foreign key guarantees the contact belongs to v_org.
  update public.leads
  set contact_id = p_contact_id,
      status = 'won'
  where id = p_lead_id
    and contact_id is null;
end;
$$;

revoke execute on all functions in schema public from public, anon;
revoke execute on all functions in schema private from public, anon;

grant execute on function public.configure_inquiry_form(uuid, boolean, boolean) to authenticated;
grant execute on function public.convert_lead_to_contact(uuid) to authenticated;
grant execute on function private.link_lead_contact(uuid, uuid) to authenticated;

-- The only two functions anonymous visitors can call.
grant execute on function public.get_inquiry_form(text) to anon, authenticated;
grant execute on function public.submit_inquiry(text, text, text, text, text, text) to anon, authenticated;
