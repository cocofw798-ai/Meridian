-- =============================================================================
-- Meridian — run the work: jobs, checklists, job photos, time tracking, and a
-- page per customer with all their quotes and invoices.
--
--   jobs                 the work itself: planned → busy → done → invoiced
--                        (or cancelled), optionally for a customer, from a
--                        quote, on a day and time, for a team member.
--   job_checklist_items  a to-do list per job (up to 100 items).
--   document_photos      now also holds job photos (before/after), never
--                        shown to customers. Up to 30 per job.
--   time_entries         time worked on a job; one running timer per person.
--                        Billed time is locked.
--   bill_job_hours()     puts a job's unbilled hours on a draft invoice in one
--                        step (SECURITY INVOKER: the caller's own rights apply).
--   contacts.portal_key  a private link per customer showing their sent quotes
--                        and invoices (get_customer_portal).
-- =============================================================================

create type public.job_status as enum ('planned', 'busy', 'done', 'invoiced', 'cancelled');

create table public.jobs (
  id                uuid primary key default gen_random_uuid(),
  organization_id   uuid not null references public.organizations (id) on delete cascade,
  contact_id        uuid,
  quote_id          uuid,
  invoice_id        uuid,
  title             text not null check (char_length(btrim(title)) between 1 and 200),
  address           text check (address is null or char_length(address) <= 300),
  notes             text check (notes is null or char_length(notes) <= 5000),
  status            public.job_status not null default 'planned',
  status_changed_at timestamptz not null default now(),
  starts_at         timestamptz,
  ends_at           timestamptz,
  assigned_to       uuid references auth.users (id) on delete set null,
  created_by        uuid references auth.users (id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint jobs_id_org_unique unique (id, organization_id),
  constraint jobs_time check (ends_at is null or (starts_at is not null and ends_at > starts_at)),
  constraint jobs_contact_same_org foreign key (contact_id, organization_id)
    references public.contacts (id, organization_id) on delete set null (contact_id),
  constraint jobs_quote_same_org foreign key (quote_id, organization_id)
    references public.quotes (id, organization_id) on delete set null (quote_id),
  constraint jobs_invoice_same_org foreign key (invoice_id, organization_id)
    references public.invoices (id, organization_id) on delete set null (invoice_id)
);

create index jobs_org_status_idx on public.jobs (organization_id, status, starts_at);
create index jobs_org_starts_idx on public.jobs (organization_id, starts_at) where starts_at is not null;
create index jobs_contact_idx on public.jobs (contact_id) where contact_id is not null;

create trigger jobs_set_updated_at
  before update on public.jobs
  for each row execute function private.set_updated_at();

create trigger jobs_pin_org
  before update on public.jobs
  for each row execute function private.prevent_organization_change();

create function private.jobs_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
    new.created_at := now();
    new.status_changed_at := now();
  elsif new.status is distinct from old.status then
    new.status_changed_at := now();
  end if;
  new.title := btrim(new.title);
  new.address := nullif(btrim(coalesce(new.address, '')), '');
  new.notes := nullif(btrim(coalesce(new.notes, '')), '');
  if new.assigned_to is not null
     and new.assigned_to is distinct from (case when tg_op = 'UPDATE' then old.assigned_to end)
     and not exists (select 1 from public.organization_memberships m
                      where m.organization_id = new.organization_id and m.user_id = new.assigned_to) then
    raise exception 'a job can only be given to someone in your team' using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger jobs_before_write
  before insert or update on public.jobs
  for each row execute function private.jobs_before_write();

-- -----------------------------------------------------------------------------
-- Checklist
-- -----------------------------------------------------------------------------
create table public.job_checklist_items (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  job_id          uuid not null,
  body            text not null check (char_length(btrim(body)) between 1 and 200),
  done            boolean not null default false,
  done_at         timestamptz,
  done_by         uuid references auth.users (id) on delete set null,
  position        integer not null default 0 check (position between 0 and 1000),
  created_at      timestamptz not null default now(),
  constraint job_checklist_items_job_same_org foreign key (job_id, organization_id)
    references public.jobs (id, organization_id) on delete cascade
);

create index job_checklist_items_job_idx on public.job_checklist_items (job_id, position, created_at);

create trigger job_checklist_items_pin_org
  before update on public.job_checklist_items
  for each row execute function private.prevent_organization_change();

create function private.job_checklist_items_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if (select count(*) from public.job_checklist_items c where c.job_id = new.job_id) >= 100 then
      raise exception 'a checklist can have up to 100 items' using errcode = '54000';
    end if;
    new.created_at := now();
  elsif new.job_id is distinct from old.job_id then
    raise exception 'a checklist item cannot move to another job' using errcode = '42501';
  end if;
  new.body := btrim(new.body);
  if new.done and (tg_op = 'INSERT' or not old.done) then
    new.done_at := now();
    new.done_by := auth.uid();
  elsif not new.done then
    new.done_at := null;
    new.done_by := null;
  end if;
  return new;
end;
$$;

create trigger job_checklist_items_before_write
  before insert or update on public.job_checklist_items
  for each row execute function private.job_checklist_items_before_write();

-- -----------------------------------------------------------------------------
-- Job photos: document_photos gains a job.
-- -----------------------------------------------------------------------------
alter table public.document_photos
  add column job_id uuid,
  drop constraint document_photos_one_document,
  add constraint document_photos_one_document check (num_nonnulls(quote_id, invoice_id, job_id) = 1),
  add constraint document_photos_job_same_org foreign key (job_id, organization_id)
    references public.jobs (id, organization_id) on delete cascade;

create index document_photos_job_idx on public.document_photos (job_id, position, created_at) where job_id is not null;

grant insert (job_id) on table public.document_photos to authenticated;

create or replace function private.document_photos_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.job_id is not null then
      if (select count(*) from public.document_photos p where p.job_id = new.job_id) >= 30 then
        raise exception 'a job can have up to 30 photos' using errcode = '54000';
      end if;
    elsif (select count(*) from public.document_photos p
            where (new.quote_id is not null and p.quote_id = new.quote_id)
               or (new.invoice_id is not null and p.invoice_id = new.invoice_id)) >= 8 then
      raise exception 'a quote or invoice can have up to 8 photos' using errcode = '54000';
    end if;
    new.created_by := auth.uid();
    new.created_at := now();
  elsif new.quote_id is distinct from old.quote_id or new.invoice_id is distinct from old.invoice_id
        or new.job_id is distinct from old.job_id then
    raise exception 'a photo cannot be moved to another document' using errcode = '42501';
  end if;
  new.caption := nullif(btrim(coalesce(new.caption, '')), '');
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Time tracking
-- -----------------------------------------------------------------------------
create table public.time_entries (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  job_id          uuid not null,
  user_id         uuid references auth.users (id) on delete set null,
  started_at      timestamptz not null default now(),
  ended_at        timestamptz,
  note            text check (note is null or char_length(note) <= 200),
  invoice_id      uuid,
  created_at      timestamptz not null default now(),
  constraint time_entries_time check (ended_at is null or (ended_at > started_at and ended_at - started_at <= interval '24 hours')),
  constraint time_entries_job_same_org foreign key (job_id, organization_id)
    references public.jobs (id, organization_id) on delete cascade,
  constraint time_entries_invoice_same_org foreign key (invoice_id, organization_id)
    references public.invoices (id, organization_id) on delete set null (invoice_id)
);

create index time_entries_job_idx on public.time_entries (job_id, started_at);
create index time_entries_org_started_idx on public.time_entries (organization_id, started_at desc);
-- One running timer per person.
create unique index time_entries_one_running on public.time_entries (user_id) where ended_at is null;

create trigger time_entries_pin_org
  before update on public.time_entries
  for each row execute function private.prevent_organization_change();

create function private.time_entries_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.user_id := auth.uid();
    new.created_at := now();
    new.invoice_id := null;
  else
    if new.job_id is distinct from old.job_id or new.user_id is distinct from old.user_id then
      raise exception 'time cannot move to another job or person' using errcode = '42501';
    end if;
    -- Billed time stays as billed. Only deleting the invoice unlinks it again.
    if old.invoice_id is not null
       and ((new.started_at, new.ended_at, new.note) is distinct from (old.started_at, old.ended_at, old.note)
            or (new.invoice_id is distinct from old.invoice_id
                and (new.invoice_id is not null
                     or exists (select 1 from public.invoices i where i.id = old.invoice_id)))) then
      raise exception 'billed time cannot be changed' using errcode = '42501';
    end if;
  end if;
  if new.ended_at is not null and new.ended_at > now() + interval '5 minutes' then
    raise exception 'time cannot end in the future' using errcode = '22023';
  end if;
  new.note := nullif(btrim(coalesce(new.note, '')), '');
  return new;
end;
$$;

create trigger time_entries_before_write
  before insert or update on public.time_entries
  for each row execute function private.time_entries_before_write();

-- -----------------------------------------------------------------------------
-- Privileges and row-level security
-- -----------------------------------------------------------------------------
revoke all on table public.jobs, public.job_checklist_items, public.time_entries from anon, authenticated;

grant select, delete on table public.jobs to authenticated;
grant insert (organization_id, contact_id, quote_id, invoice_id, title, address, notes, status, starts_at, ends_at, assigned_to)
  on table public.jobs to authenticated;
grant update (contact_id, quote_id, invoice_id, title, address, notes, status, starts_at, ends_at, assigned_to)
  on table public.jobs to authenticated;

grant select, delete on table public.job_checklist_items to authenticated;
grant insert (organization_id, job_id, body, done, position) on table public.job_checklist_items to authenticated;
grant update (body, done, position) on table public.job_checklist_items to authenticated;

grant select, delete on table public.time_entries to authenticated;
grant insert (organization_id, job_id, started_at, ended_at, note) on table public.time_entries to authenticated;
grant update (started_at, ended_at, note, invoice_id) on table public.time_entries to authenticated;

alter table public.jobs enable row level security;
alter table public.job_checklist_items enable row level security;
alter table public.time_entries enable row level security;

create policy jobs_select_member on public.jobs
  for select to authenticated using ((select private.is_member(organization_id)));
create policy jobs_insert_writer on public.jobs
  for insert to authenticated
  with check ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])));
create policy jobs_update_writer on public.jobs
  for update to authenticated
  using ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])))
  with check ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])));
create policy jobs_delete_writer on public.jobs
  for delete to authenticated
  using ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])));

create policy job_checklist_items_select_member on public.job_checklist_items
  for select to authenticated using ((select private.is_member(organization_id)));
create policy job_checklist_items_insert_writer on public.job_checklist_items
  for insert to authenticated
  with check ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])));
create policy job_checklist_items_update_writer on public.job_checklist_items
  for update to authenticated
  using ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])))
  with check ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])));
create policy job_checklist_items_delete_writer on public.job_checklist_items
  for delete to authenticated
  using ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])));

create policy time_entries_select_member on public.time_entries
  for select to authenticated using ((select private.is_member(organization_id)));
create policy time_entries_insert_writer on public.time_entries
  for insert to authenticated
  with check ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])));
create policy time_entries_update_writer on public.time_entries
  for update to authenticated
  using ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])))
  with check ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])));
create policy time_entries_delete_writer on public.time_entries
  for delete to authenticated
  using ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])));

-- -----------------------------------------------------------------------------
-- Bill a job's hours. Adds one line ("Work: <job>, 3.5 h") to the job's draft
-- invoice, or to a new draft invoice for the job's customer, and links the
-- time to it. Runs with the caller's own rights, so the usual rules apply.
-- Returns the invoice.
-- -----------------------------------------------------------------------------
create function public.bill_job_hours(p_job_id uuid, p_rate_minor bigint, p_tax_rate_bp integer default 0)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  j         public.jobs;
  v_invoice uuid;
  v_minutes numeric;
  v_hours   numeric(12, 2);
  v_pos     integer;
  v_name    text;
  v_email   text;
begin
  if p_rate_minor is null or p_rate_minor < 0 or p_rate_minor > 10000000000 then
    raise exception 'enter an hourly rate' using errcode = '22023';
  end if;
  if p_tax_rate_bp is null or p_tax_rate_bp < 0 or p_tax_rate_bp > 10000 then
    raise exception 'enter a VAT rate between 0 and 100%%' using errcode = '22023';
  end if;

  select * into j from public.jobs where id = p_job_id for update;
  if j.id is null then
    raise exception 'job not found' using errcode = 'P0002';
  end if;

  select coalesce(sum(extract(epoch from (t.ended_at - t.started_at)) / 60), 0) into v_minutes
  from public.time_entries t
  where t.job_id = j.id and t.ended_at is not null and t.invoice_id is null;
  v_hours := round(v_minutes / 60, 2);
  if v_hours <= 0 then
    raise exception 'no unbilled hours on this job' using errcode = '22023';
  end if;

  select i.id into v_invoice from public.invoices i where i.id = j.invoice_id and i.status = 'draft';
  if v_invoice is null then
    if j.contact_id is null then
      raise exception 'add a customer to the job first' using errcode = '22023';
    end if;
    select c.name, c.email into v_name, v_email from public.contacts c where c.id = j.contact_id;
    insert into public.invoices (organization_id, title, customer_name, customer_email, contact_id, quote_id)
    values (j.organization_id, j.title, v_name, v_email, j.contact_id, j.quote_id)
    returning id into v_invoice;
  end if;

  select coalesce(max(position) + 1, 0) into v_pos from public.invoice_items where invoice_id = v_invoice;
  insert into public.invoice_items (organization_id, invoice_id, position, description, quantity, unit_price_minor, tax_rate_bp)
  values (j.organization_id, v_invoice, least(v_pos, 1000), left('Work: ' || j.title || ', ' || trim(to_char(v_hours, 'FM9999990.99')) || ' h', 500),
          v_hours, p_rate_minor, p_tax_rate_bp);

  update public.time_entries set invoice_id = v_invoice
  where job_id = j.id and ended_at is not null and invoice_id is null;

  update public.jobs set invoice_id = v_invoice,
                         status = case when status in ('planned', 'busy', 'done') then 'invoiced'::public.job_status else status end
  where id = j.id;

  return v_invoice;
end;
$$;

grant execute on function public.bill_job_hours(uuid, bigint, integer) to authenticated;

-- -----------------------------------------------------------------------------
-- Customer page: one private link per customer with their sent quotes and
-- invoices. Writers can replace the link if it was shared by mistake.
-- -----------------------------------------------------------------------------
alter table public.contacts
  add column portal_key text not null unique default encode(extensions.gen_random_bytes(16), 'hex')
    check (portal_key ~ '^[0-9a-f]{32}$');

create function public.reset_customer_portal(p_contact_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid;
  v_key text := encode(extensions.gen_random_bytes(16), 'hex');
begin
  select organization_id into v_org from public.contacts where id = p_contact_id;
  if v_org is null or not private.has_role(v_org, array['owner', 'admin', 'member']::public.org_role[]) then
    raise exception 'customer not found' using errcode = 'P0002';
  end if;
  update public.contacts set portal_key = v_key where id = p_contact_id;
  return v_key;
end;
$$;

grant execute on function public.reset_customer_portal(uuid) to authenticated;

create function public.get_customer_portal(p_key text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  c public.contacts;
  o public.organizations;
begin
  if p_key is null or p_key !~ '^[0-9a-f]{32}$' then
    return null;
  end if;
  select * into c from public.contacts where portal_key = p_key;
  if c.id is null then
    return null;
  end if;
  select * into o from public.organizations where id = c.organization_id;
  return jsonb_build_object(
    'business', o.name,
    'logo', o.logo,
    'brand_color', case when private.organization_plan(o.id) <> 'free' then o.brand_color end,
    'sent_with', private.subscribed_plan(o.id) is null,
    'customer', c.name,
    'quotes', coalesce((
      select jsonb_agg(jsonb_build_object(
               'number', q.number, 'title', q.title, 'status', q.status, 'total_minor', q.total_minor,
               'currency_code', q.currency_code, 'valid_until', q.valid_until, 'date', coalesce(q.sent_at, q.created_at),
               'public_key', q.public_key)
             order by coalesce(q.sent_at, q.created_at) desc)
      from (select * from public.quotes q0
             where q0.contact_id = c.id and q0.status <> 'draft'
             order by coalesce(q0.sent_at, q0.created_at) desc limit 100) q
    ), '[]'::jsonb),
    'invoices', coalesce((
      select jsonb_agg(jsonb_build_object(
               'number', i.number, 'title', i.title, 'status', i.status, 'total_minor', i.total_minor,
               'credit', i.credit_for is not null,
               'currency_code', i.currency_code, 'issue_date', i.issue_date, 'due_date', i.due_date,
               'public_key', i.public_key)
             order by i.issue_date desc nulls last, i.created_at desc)
      from (select * from public.invoices i0
             where i0.contact_id = c.id and i0.status <> 'draft'
             order by i0.issue_date desc nulls last, i0.created_at desc limit 100) i
    ), '[]'::jsonb)
  );
end;
$$;

grant execute on function public.get_customer_portal(text) to anon, authenticated;
