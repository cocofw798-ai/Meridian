-- =============================================================================
-- Meridian M3 — Invoices
--
--   organizations  + payment_details (how customers pay: bank details, etc.)
--                  + payment_terms_days (default days until an invoice is due)
--   invoices       a bill to a customer, optionally created from a quote
--   invoice_items  its lines (same money rules as quote lines)
--
-- Invoice numbers must be sequential without gaps in most of Europe, so:
--   * a draft has no number; the number is assigned when it is first sent;
--   * an invoice that has a number can never be deleted, only voided.
-- Only drafts can be edited. Paid and void are recorded with timestamps.
-- =============================================================================

create type public.invoice_status as enum ('draft', 'sent', 'paid', 'void');

-- -----------------------------------------------------------------------------
-- Organization payment settings
-- -----------------------------------------------------------------------------
alter table public.organizations
  add column payment_details text check (payment_details is null or char_length(payment_details) <= 1000),
  add column payment_terms_days integer not null default 14 check (payment_terms_days between 0 and 365);

grant update (payment_details, payment_terms_days) on table public.organizations to authenticated;

create or replace function private.audit_organization_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_changed text[] := array[]::text[];
begin
  if new.name is distinct from old.name then v_changed := array_append(v_changed, 'name'); end if;
  if new.currency_code is distinct from old.currency_code then v_changed := array_append(v_changed, 'currency_code'); end if;
  if new.timezone is distinct from old.timezone then v_changed := array_append(v_changed, 'timezone'); end if;
  if new.payment_details is distinct from old.payment_details then v_changed := array_append(v_changed, 'payment_details'); end if;
  if new.payment_terms_days is distinct from old.payment_terms_days then v_changed := array_append(v_changed, 'payment_terms_days'); end if;
  if cardinality(v_changed) > 0 then
    perform private.write_audit(new.id, 'organization.updated', 'organization', new.id,
      jsonb_build_object('fields', to_jsonb(v_changed)));
  end if;
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Tables
-- -----------------------------------------------------------------------------
create table public.invoices (
  id                uuid primary key default gen_random_uuid(),
  organization_id   uuid not null references public.organizations (id) on delete cascade,
  -- Assigned when the invoice is first sent; never reused.
  number            integer check (number > 0),
  title             text not null check (char_length(btrim(title)) between 1 and 200),
  customer_name     text not null check (char_length(btrim(customer_name)) between 1 and 200),
  customer_email    text check (customer_email is null
                                or (char_length(customer_email) <= 254 and customer_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  notes             text check (notes is null or char_length(notes) <= 5000),
  issue_date        date,
  due_date          date,
  -- Always (re)set by invoices_before_insert; the defaults only keep clients
  -- from having to send them.
  currency_code     text not null default 'XXX' check (currency_code ~ '^[A-Z]{3}$'),
  status            public.invoice_status not null default 'draft',
  public_key        text not null unique default encode(extensions.gen_random_bytes(16), 'hex')
                    check (public_key ~ '^[0-9a-f]{32}$'),
  subtotal_minor    bigint not null default 0,
  tax_minor         bigint not null default 0,
  total_minor       bigint not null default 0,
  quote_id          uuid,
  contact_id        uuid,
  status_changed_at timestamptz not null default now(),
  sent_at           timestamptz,
  paid_at           timestamptz,
  created_by        uuid references auth.users (id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint invoices_number_unique unique (organization_id, number),
  constraint invoices_id_org_unique unique (id, organization_id),
  constraint invoices_due_after_issue check (due_date is null or issue_date is null or due_date >= issue_date),
  constraint invoices_contact_same_org
    foreign key (contact_id, organization_id)
    references public.contacts (id, organization_id)
    on delete set null (contact_id),
  constraint invoices_quote_same_org
    foreign key (quote_id, organization_id)
    references public.quotes (id, organization_id)
    on delete set null (quote_id)
);

create index invoices_org_status_idx on public.invoices (organization_id, status, created_at desc);
create index invoices_org_created_idx on public.invoices (organization_id, created_at desc);
create index invoices_contact_idx on public.invoices (contact_id) where contact_id is not null;
create index invoices_quote_idx on public.invoices (quote_id) where quote_id is not null;

create table public.invoice_items (
  id               uuid primary key default gen_random_uuid(),
  organization_id  uuid not null,
  invoice_id       uuid not null,
  position         integer not null default 0 check (position between 0 and 1000),
  description      text not null check (char_length(btrim(description)) between 1 and 500),
  quantity         numeric(12, 2) not null default 1 check (quantity > 0 and quantity <= 1000000),
  unit_price_minor bigint not null check (unit_price_minor between 0 and 10000000000),
  tax_rate_bp      integer not null default 0 check (tax_rate_bp between 0 and 10000),
  subtotal_minor   bigint generated always as (round(quantity * unit_price_minor)::bigint) stored,
  tax_minor        bigint generated always as (
                     round(round(quantity * unit_price_minor) * tax_rate_bp / 10000)::bigint
                   ) stored,
  created_at       timestamptz not null default now(),
  constraint invoice_items_invoice_same_org
    foreign key (invoice_id, organization_id)
    references public.invoices (id, organization_id)
    on delete cascade
);

create index invoice_items_invoice_idx on public.invoice_items (invoice_id, position, created_at);
create index invoice_items_org_idx on public.invoice_items (organization_id);

-- -----------------------------------------------------------------------------
-- Triggers: invoices
-- -----------------------------------------------------------------------------
create trigger invoices_set_updated_at
  before update on public.invoices
  for each row execute function private.set_updated_at();

create trigger invoices_pin_org
  before update on public.invoices
  for each row execute function private.prevent_organization_change();

create function private.invoices_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select o.currency_code into new.currency_code
  from public.organizations o
  where o.id = new.organization_id;

  new.number := null;
  new.issue_date := null;
  new.public_key := encode(extensions.gen_random_bytes(16), 'hex');
  new.status := 'draft';
  new.subtotal_minor := 0;
  new.tax_minor := 0;
  new.total_minor := 0;
  new.sent_at := null;
  new.paid_at := null;
  new.status_changed_at := now();
  new.created_by := auth.uid();
  new.title := btrim(new.title);
  new.customer_name := btrim(new.customer_name);
  return new;
end;
$$;

create trigger invoices_before_insert
  before insert on public.invoices
  for each row execute function private.invoices_before_insert();

-- Editing and status rules, numbering on first send. SECURITY DEFINER so the
-- per-organization numbering sees every invoice; it only ever touches NEW.
create function private.invoices_before_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date;
  v_terms integer;
begin
  if old.status <> 'draft' and (
       new.title is distinct from old.title
       or new.customer_name is distinct from old.customer_name
       or new.customer_email is distinct from old.customer_email
       or new.notes is distinct from old.notes
       or new.due_date is distinct from old.due_date
     ) then
    raise exception 'invoice is locked: move it back to draft to edit it' using errcode = '55000';
  end if;

  if new.status is distinct from old.status then
    if old.status = 'void' then
      raise exception 'a void invoice cannot be changed' using errcode = '55000';
    end if;

    if new.status = 'draft' and old.status <> 'sent' then
      raise exception 'only a sent invoice can go back to draft' using errcode = '55000';
    end if;

    if new.status in ('paid', 'void') and old.number is null then
      raise exception 'send the invoice first, or delete the draft' using errcode = '55000';
    end if;

    if new.status = 'sent' then
      if not exists (select 1 from public.invoice_items i where i.invoice_id = new.id) then
        raise exception 'add at least one line before sending' using errcode = '23514';
      end if;

      if old.number is null then
        select (now() at time zone o.timezone)::date, o.payment_terms_days
          into v_today, v_terms
        from public.organizations o
        where o.id = new.organization_id;

        perform pg_catalog.pg_advisory_xact_lock(
          pg_catalog.hashtextextended('invoices:' || new.organization_id::text, 0));
        select coalesce(max(i.number), 0) + 1 into new.number
        from public.invoices i
        where i.organization_id = new.organization_id;

        new.issue_date := v_today;
        if new.due_date is null or new.due_date < v_today then
          new.due_date := v_today + v_terms;
        end if;
      end if;
      new.sent_at := coalesce(old.sent_at, now());
      new.paid_at := null;
    elsif new.status = 'paid' then
      new.paid_at := now();
    elsif new.status = 'draft' then
      new.paid_at := null;
    end if;

    new.status_changed_at := now();
  end if;

  -- Never let a client change these, whatever happens above.
  if new.number is distinct from old.number and old.number is not null then
    raise exception 'invoice numbers cannot be changed' using errcode = '42501';
  end if;

  new.title := btrim(new.title);
  new.customer_name := btrim(new.customer_name);
  return new;
end;
$$;

create trigger invoices_before_update
  before update on public.invoices
  for each row execute function private.invoices_before_update();

-- -----------------------------------------------------------------------------
-- Triggers: invoice_items (only drafts change; totals follow the lines)
-- -----------------------------------------------------------------------------
create trigger invoice_items_pin_org
  before update on public.invoice_items
  for each row execute function private.prevent_organization_change();

create function private.invoice_items_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invoice uuid := case when tg_op = 'DELETE' then old.invoice_id else new.invoice_id end;
  v_status public.invoice_status;
begin
  if tg_op = 'UPDATE' and new.invoice_id is distinct from old.invoice_id then
    raise exception 'a line cannot be moved to another invoice' using errcode = '42501';
  end if;

  select i.status into v_status from public.invoices i where i.id = v_invoice;
  -- No invoice: it is being deleted (cascade), so let the lines go with it.
  if v_status is not null and v_status <> 'draft' then
    raise exception 'invoice is locked: move it back to draft to edit it' using errcode = '55000';
  end if;

  if tg_op = 'INSERT'
     and (select count(*) from public.invoice_items i where i.invoice_id = v_invoice) >= 100 then
    raise exception 'an invoice can have at most 100 lines' using errcode = '54000';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  new.description := btrim(new.description);
  return new;
end;
$$;

create trigger invoice_items_guard
  before insert or update or delete on public.invoice_items
  for each row execute function private.invoice_items_guard();

create function private.invoice_items_recalc()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invoice uuid := case when tg_op = 'DELETE' then old.invoice_id else new.invoice_id end;
begin
  update public.invoices inv
  set subtotal_minor = t.subtotal,
      tax_minor = t.tax,
      total_minor = t.subtotal + t.tax
  from (
    select coalesce(sum(i.subtotal_minor), 0)::bigint as subtotal,
           coalesce(sum(i.tax_minor), 0)::bigint as tax
    from public.invoice_items i
    where i.invoice_id = v_invoice
  ) t
  where inv.id = v_invoice;
  return null;
end;
$$;

create trigger invoice_items_recalc
  after insert or update or delete on public.invoice_items
  for each row execute function private.invoice_items_recalc();

-- -----------------------------------------------------------------------------
-- Privileges
-- -----------------------------------------------------------------------------
revoke all on table public.invoices, public.invoice_items from anon, authenticated;

grant select, delete on table public.invoices to authenticated;
grant insert (organization_id, title, customer_name, customer_email, notes, due_date, contact_id, quote_id)
  on table public.invoices to authenticated;
grant update (title, customer_name, customer_email, notes, due_date, status)
  on table public.invoices to authenticated;

grant select, delete on table public.invoice_items to authenticated;
grant insert (organization_id, invoice_id, position, description, quantity, unit_price_minor, tax_rate_bp)
  on table public.invoice_items to authenticated;
grant update (position, description, quantity, unit_price_minor, tax_rate_bp)
  on table public.invoice_items to authenticated;

-- -----------------------------------------------------------------------------
-- Row Level Security
-- -----------------------------------------------------------------------------
alter table public.invoices enable row level security;
alter table public.invoice_items enable row level security;

create policy invoices_select_member on public.invoices
  for select to authenticated
  using ((select private.is_member(organization_id)));

create policy invoices_insert_writer on public.invoices
  for insert to authenticated
  with check ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])));

create policy invoices_update_writer on public.invoices
  for update to authenticated
  using ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])))
  with check ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])));

-- Only never-sent drafts can be deleted, by anyone who can write.
create policy invoices_delete_unsent_draft on public.invoices
  for delete to authenticated
  using (
    status = 'draft' and number is null
    and (select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[]))
  );

create policy invoice_items_select_member on public.invoice_items
  for select to authenticated
  using ((select private.is_member(organization_id)));

create policy invoice_items_insert_writer on public.invoice_items
  for insert to authenticated
  with check ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])));

create policy invoice_items_update_writer on public.invoice_items
  for update to authenticated
  using ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])))
  with check ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])));

create policy invoice_items_delete_writer on public.invoice_items
  for delete to authenticated
  using ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])));

-- -----------------------------------------------------------------------------
-- Audit (numbers, statuses and field names only)
-- -----------------------------------------------------------------------------
create function private.audit_invoices()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_changed text[] := array[]::text[];
begin
  if tg_op = 'INSERT' then
    perform private.write_audit(new.organization_id, 'invoice.created', 'invoice', new.id);
    return new;
  elsif tg_op = 'UPDATE' then
    if new.status is distinct from old.status then
      perform private.write_audit(new.organization_id, 'invoice.status_changed', 'invoice', new.id,
        jsonb_build_object('number', new.number, 'from', old.status, 'to', new.status));
    end if;
    if new.title is distinct from old.title then v_changed := array_append(v_changed, 'title'); end if;
    if new.customer_name is distinct from old.customer_name then v_changed := array_append(v_changed, 'customer_name'); end if;
    if new.customer_email is distinct from old.customer_email then v_changed := array_append(v_changed, 'customer_email'); end if;
    if new.notes is distinct from old.notes then v_changed := array_append(v_changed, 'notes'); end if;
    if new.due_date is distinct from old.due_date then v_changed := array_append(v_changed, 'due_date'); end if;
    if cardinality(v_changed) > 0 then
      perform private.write_audit(new.organization_id, 'invoice.updated', 'invoice', new.id,
        jsonb_build_object('number', new.number, 'fields', to_jsonb(v_changed)));
    end if;
    return new;
  else
    if exists (select 1 from public.organizations where id = old.organization_id) then
      perform private.write_audit(old.organization_id, 'invoice.deleted', 'invoice', old.id);
    end if;
    return old;
  end if;
end;
$$;

create trigger invoices_audit
  after insert or update or delete on public.invoices
  for each row execute function private.audit_invoices();

-- =============================================================================
-- RPCs
-- =============================================================================

-- Copy a quote (header and lines) into a new draft invoice. SECURITY INVOKER:
-- the caller's own RLS rules apply to reading the quote and to every insert.
create function public.create_invoice_from_quote(p_quote_id uuid)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_quote public.quotes%rowtype;
  v_invoice uuid;
begin
  select * into v_quote from public.quotes where id = p_quote_id;
  if not found then
    raise exception 'quote not found' using errcode = 'P0002';
  end if;
  if not private.has_role(v_quote.organization_id, array['owner', 'admin', 'member']::public.org_role[]) then
    raise exception 'insufficient permissions' using errcode = '42501';
  end if;

  insert into public.invoices (organization_id, quote_id, contact_id, title, customer_name, customer_email)
  values (v_quote.organization_id, v_quote.id, v_quote.contact_id, v_quote.title, v_quote.customer_name, v_quote.customer_email)
  returning id into v_invoice;

  insert into public.invoice_items (organization_id, invoice_id, position, description, quantity, unit_price_minor, tax_rate_bp)
  select v_quote.organization_id, v_invoice, i.position, i.description, i.quantity, i.unit_price_minor, i.tax_rate_bp
  from public.quote_items i
  where i.quote_id = v_quote.id
  order by i.position, i.created_at;

  return v_invoice;
end;
$$;

-- Members: headline numbers for the dashboard (RLS applies).
create function public.invoice_summary(p_organization_id uuid)
returns table (
  draft_count bigint,
  unpaid_count bigint,
  unpaid_total_minor bigint,
  overdue_count bigint,
  overdue_total_minor bigint,
  paid_month_count bigint,
  paid_month_total_minor bigint,
  currency_code text
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    count(*) filter (where i.status = 'draft'),
    count(*) filter (where i.status = 'sent'),
    coalesce(sum(i.total_minor) filter (where i.status = 'sent' and i.currency_code = o.currency_code), 0)::bigint,
    count(*) filter (where i.status = 'sent' and i.due_date < (now() at time zone o.timezone)::date),
    coalesce(sum(i.total_minor) filter (where i.status = 'sent' and i.currency_code = o.currency_code
                       and i.due_date < (now() at time zone o.timezone)::date), 0)::bigint,
    count(*) filter (where i.status = 'paid'
                       and i.paid_at >= (date_trunc('month', now() at time zone o.timezone) at time zone o.timezone)),
    coalesce(sum(i.total_minor) filter (where i.status = 'paid' and i.currency_code = o.currency_code
                       and i.paid_at >= (date_trunc('month', now() at time zone o.timezone) at time zone o.timezone)), 0)::bigint,
    o.currency_code
  from public.organizations o
  left join public.invoices i on i.organization_id = o.id
  where o.id = p_organization_id
  group by o.id, o.currency_code;
$$;

-- Public: a sent, paid or void invoice by its key. Drafts are never visible.
create function public.get_public_invoice(p_public_key text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'organization_name', o.name,
    'payment_details', o.payment_details,
    'number', inv.number,
    'title', inv.title,
    'customer_name', inv.customer_name,
    'notes', inv.notes,
    'issue_date', inv.issue_date,
    'due_date', inv.due_date,
    'currency_code', inv.currency_code,
    'status', inv.status,
    'subtotal_minor', inv.subtotal_minor,
    'tax_minor', inv.tax_minor,
    'total_minor', inv.total_minor,
    'paid_at', inv.paid_at,
    'overdue', inv.status = 'sent' and inv.due_date < (now() at time zone o.timezone)::date,
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
               'description', i.description,
               'quantity', i.quantity,
               'unit_price_minor', i.unit_price_minor,
               'tax_rate_bp', i.tax_rate_bp,
               'subtotal_minor', i.subtotal_minor
             ) order by i.position, i.created_at)
      from public.invoice_items i
      where i.invoice_id = inv.id
    ), '[]'::jsonb)
  )
  from public.invoices inv
  join public.organizations o on o.id = inv.organization_id
  where p_public_key ~ '^[0-9a-f]{32}$'
    and inv.public_key = p_public_key
    and inv.status <> 'draft';
$$;

-- Revoke only this migration's functions (a blanket revoke would undo the
-- public grants of earlier migrations).
revoke execute on function
  public.create_invoice_from_quote(uuid),
  public.invoice_summary(uuid),
  public.get_public_invoice(text),
  private.invoices_before_insert(),
  private.invoices_before_update(),
  private.invoice_items_guard(),
  private.invoice_items_recalc(),
  private.audit_invoices()
from public, anon, authenticated;

grant execute on function public.create_invoice_from_quote(uuid) to authenticated;
grant execute on function public.invoice_summary(uuid) to authenticated;
grant execute on function public.get_public_invoice(text) to anon, authenticated;
