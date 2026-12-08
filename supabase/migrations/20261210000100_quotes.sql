-- =============================================================================
-- Meridian M2 — Quotes
--
--   quotes       a priced offer to a customer, optionally linked to a lead
--                and/or a customer (contact) of the same organization
--   quote_items  the lines of a quote
--
-- Money: bigint minor units (cents) plus the organization's currency code,
-- copied onto the quote when it is created. Line totals are generated
-- columns and quote totals are maintained by the database, so no client can
-- send a total that doesn't match its lines.
--
-- Lifecycle: draft -> sent -> accepted | declined. Only drafts can be edited.
-- A sent quote can be opened by the customer through a random public key
-- (never the quote id) and accepted or declined exactly once.
-- Sending a quote moves its lead to "quoted"; acceptance moves it to "won".
-- =============================================================================

create type public.quote_status as enum ('draft', 'sent', 'accepted', 'declined');

create table public.quotes (
  id                uuid primary key default gen_random_uuid(),
  organization_id   uuid not null references public.organizations (id) on delete cascade,
  -- number, currency_code and public_key are always (re)set by
  -- quotes_before_insert; the defaults only keep clients from sending them.
  number            integer not null default 0 check (number > 0),
  title             text not null check (char_length(btrim(title)) between 1 and 200),
  customer_name     text not null check (char_length(btrim(customer_name)) between 1 and 200),
  customer_email    text check (customer_email is null
                                or (char_length(customer_email) <= 254 and customer_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  notes             text check (notes is null or char_length(notes) <= 5000),
  valid_until       date,
  currency_code     text not null default 'XXX' check (currency_code ~ '^[A-Z]{3}$'),
  status            public.quote_status not null default 'draft',
  public_key        text not null unique default encode(extensions.gen_random_bytes(16), 'hex') check (public_key ~ '^[0-9a-f]{32}$'),
  subtotal_minor    bigint not null default 0,
  tax_minor         bigint not null default 0,
  total_minor       bigint not null default 0,
  contact_id        uuid,
  lead_id           uuid,
  status_changed_at timestamptz not null default now(),
  sent_at           timestamptz,
  responded_at      timestamptz,
  created_by        uuid references auth.users (id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint quotes_number_unique unique (organization_id, number),
  constraint quotes_id_org_unique unique (id, organization_id),
  constraint quotes_contact_same_org
    foreign key (contact_id, organization_id)
    references public.contacts (id, organization_id)
    on delete set null (contact_id),
  constraint quotes_lead_same_org
    foreign key (lead_id, organization_id)
    references public.leads (id, organization_id)
    on delete set null (lead_id)
);

create index quotes_org_status_idx on public.quotes (organization_id, status, created_at desc);
create index quotes_org_created_idx on public.quotes (organization_id, created_at desc);
create index quotes_contact_idx on public.quotes (contact_id) where contact_id is not null;
create index quotes_lead_idx on public.quotes (lead_id) where lead_id is not null;

create table public.quote_items (
  id               uuid primary key default gen_random_uuid(),
  organization_id  uuid not null,
  quote_id         uuid not null,
  position         integer not null default 0 check (position between 0 and 1000),
  description      text not null check (char_length(btrim(description)) between 1 and 500),
  quantity         numeric(12, 2) not null default 1 check (quantity > 0 and quantity <= 1000000),
  -- Up to 100,000,000.00 per unit; with 100 lines the totals stay far below
  -- the bigint limit.
  unit_price_minor bigint not null check (unit_price_minor between 0 and 10000000000),
  -- Basis points: 2100 = 21%.
  tax_rate_bp      integer not null default 0 check (tax_rate_bp between 0 and 10000),
  subtotal_minor   bigint generated always as (round(quantity * unit_price_minor)::bigint) stored,
  tax_minor        bigint generated always as (
                     round(round(quantity * unit_price_minor) * tax_rate_bp / 10000)::bigint
                   ) stored,
  created_at       timestamptz not null default now(),
  constraint quote_items_quote_same_org
    foreign key (quote_id, organization_id)
    references public.quotes (id, organization_id)
    on delete cascade
);

create index quote_items_quote_idx on public.quote_items (quote_id, position, created_at);
create index quote_items_org_idx on public.quote_items (organization_id);

-- -----------------------------------------------------------------------------
-- Triggers: quotes
-- -----------------------------------------------------------------------------
create trigger quotes_set_updated_at
  before update on public.quotes
  for each row execute function private.set_updated_at();

create trigger quotes_pin_org
  before update on public.quotes
  for each row execute function private.prevent_organization_change();

-- Number, currency, public key and authorship are always set by the database.
-- SECURITY DEFINER so the per-organization numbering sees every quote and can
-- read the organization's currency.
create function private.quotes_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Serialize numbering per organization (no privileges needed for this lock).
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('quotes:' || new.organization_id::text, 0));

  select coalesce(max(q.number), 0) + 1 into new.number
  from public.quotes q
  where q.organization_id = new.organization_id;

  select o.currency_code into new.currency_code
  from public.organizations o
  where o.id = new.organization_id;

  new.public_key := encode(extensions.gen_random_bytes(16), 'hex');
  new.status := 'draft';
  new.subtotal_minor := 0;
  new.tax_minor := 0;
  new.total_minor := 0;
  new.sent_at := null;
  new.responded_at := null;
  new.status_changed_at := now();
  new.created_by := auth.uid();
  new.title := btrim(new.title);
  new.customer_name := btrim(new.customer_name);
  return new;
end;
$$;

create trigger quotes_before_insert
  before insert on public.quotes
  for each row execute function private.quotes_before_insert();

-- Only drafts can be edited; status changes stamp their timestamps; a quote
-- needs at least one line before it can be sent.
create function private.quotes_before_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status <> 'draft' and (
       new.title is distinct from old.title
       or new.customer_name is distinct from old.customer_name
       or new.customer_email is distinct from old.customer_email
       or new.notes is distinct from old.notes
       or new.valid_until is distinct from old.valid_until
     ) then
    raise exception 'quote is locked: move it back to draft to edit it' using errcode = '55000';
  end if;

  if new.status is distinct from old.status then
    new.status_changed_at := now();
    if new.status = 'sent' then
      if not exists (select 1 from public.quote_items i where i.quote_id = new.id) then
        raise exception 'add at least one line before sending' using errcode = '23514';
      end if;
      new.sent_at := now();
      new.responded_at := null;
    elsif new.status in ('accepted', 'declined') then
      new.responded_at := now();
    else
      new.responded_at := null;
    end if;
  end if;

  new.title := btrim(new.title);
  new.customer_name := btrim(new.customer_name);
  return new;
end;
$$;

create trigger quotes_before_update
  before update on public.quotes
  for each row execute function private.quotes_before_update();

-- Keep the linked lead's stage in step with the quote.
create function private.quotes_sync_lead()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.lead_id is not null and new.status is distinct from old.status then
    if new.status = 'sent' then
      update public.leads set status = 'quoted'
      where id = new.lead_id and organization_id = new.organization_id and status in ('new', 'contacted');
    elsif new.status = 'accepted' then
      update public.leads set status = 'won'
      where id = new.lead_id and organization_id = new.organization_id and status <> 'won';
    end if;
  end if;
  return null;
end;
$$;

create trigger quotes_sync_lead
  after update of status on public.quotes
  for each row execute function private.quotes_sync_lead();

-- -----------------------------------------------------------------------------
-- Triggers: quote_items
-- -----------------------------------------------------------------------------
create trigger quote_items_pin_org
  before update on public.quote_items
  for each row execute function private.prevent_organization_change();

-- Lines can only change while their quote is a draft, and a quote holds at
-- most 100 lines. SECURITY DEFINER so the check does not depend on what the
-- caller can see.
create function private.quote_items_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_quote uuid := case when tg_op = 'DELETE' then old.quote_id else new.quote_id end;
  v_status public.quote_status;
begin
  if tg_op = 'UPDATE' and new.quote_id is distinct from old.quote_id then
    raise exception 'a line cannot be moved to another quote' using errcode = '42501';
  end if;

  select q.status into v_status from public.quotes q where q.id = v_quote;
  -- No quote: it is being deleted (cascade), so let the lines go with it.
  if v_status is not null and v_status <> 'draft' then
    raise exception 'quote is locked: move it back to draft to edit it' using errcode = '55000';
  end if;

  if tg_op = 'INSERT'
     and (select count(*) from public.quote_items i where i.quote_id = v_quote) >= 100 then
    raise exception 'a quote can have at most 100 lines' using errcode = '54000';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  new.description := btrim(new.description);
  return new;
end;
$$;

create trigger quote_items_guard
  before insert or update or delete on public.quote_items
  for each row execute function private.quote_items_guard();

-- Totals always equal the sum of the lines.
create function private.quote_items_recalc()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_quote uuid := case when tg_op = 'DELETE' then old.quote_id else new.quote_id end;
begin
  update public.quotes q
  set subtotal_minor = t.subtotal,
      tax_minor = t.tax,
      total_minor = t.subtotal + t.tax
  from (
    select coalesce(sum(i.subtotal_minor), 0)::bigint as subtotal,
           coalesce(sum(i.tax_minor), 0)::bigint as tax
    from public.quote_items i
    where i.quote_id = v_quote
  ) t
  where q.id = v_quote;
  return null;
end;
$$;

create trigger quote_items_recalc
  after insert or update or delete on public.quote_items
  for each row execute function private.quote_items_recalc();

-- -----------------------------------------------------------------------------
-- Privileges
-- -----------------------------------------------------------------------------
revoke all on table public.quotes, public.quote_items from anon, authenticated;

-- Number, currency, totals, public key, timestamps and authorship are never
-- client-writable.
grant select, delete on table public.quotes to authenticated;
grant insert (organization_id, title, customer_name, customer_email, notes, valid_until, contact_id, lead_id)
  on table public.quotes to authenticated;
grant update (title, customer_name, customer_email, notes, valid_until, status)
  on table public.quotes to authenticated;

grant select, delete on table public.quote_items to authenticated;
grant insert (organization_id, quote_id, position, description, quantity, unit_price_minor, tax_rate_bp)
  on table public.quote_items to authenticated;
grant update (position, description, quantity, unit_price_minor, tax_rate_bp)
  on table public.quote_items to authenticated;

-- -----------------------------------------------------------------------------
-- Row Level Security
-- -----------------------------------------------------------------------------
alter table public.quotes enable row level security;
alter table public.quote_items enable row level security;

create policy quotes_select_member on public.quotes
  for select to authenticated
  using ((select private.is_member(organization_id)));

create policy quotes_insert_writer on public.quotes
  for insert to authenticated
  with check ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])));

create policy quotes_update_writer on public.quotes
  for update to authenticated
  using ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])))
  with check ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])));

-- Members may delete drafts; owners and admins may delete any quote.
create policy quotes_delete on public.quotes
  for delete to authenticated
  using (
    (status = 'draft'
     and (select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])))
    or (select private.has_role(organization_id, array['owner', 'admin']::public.org_role[]))
  );

create policy quote_items_select_member on public.quote_items
  for select to authenticated
  using ((select private.is_member(organization_id)));

create policy quote_items_insert_writer on public.quote_items
  for insert to authenticated
  with check ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])));

create policy quote_items_update_writer on public.quote_items
  for update to authenticated
  using ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])))
  with check ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])));

create policy quote_items_delete_writer on public.quote_items
  for delete to authenticated
  using ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])));

-- -----------------------------------------------------------------------------
-- Audit (numbers, statuses and field names; never prices or customer data)
-- -----------------------------------------------------------------------------
create function private.audit_quotes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_changed text[] := array[]::text[];
begin
  if tg_op = 'INSERT' then
    perform private.write_audit(new.organization_id, 'quote.created', 'quote', new.id,
      jsonb_build_object('number', new.number));
    return new;
  elsif tg_op = 'UPDATE' then
    if new.status is distinct from old.status then
      perform private.write_audit(new.organization_id, 'quote.status_changed', 'quote', new.id,
        jsonb_build_object('number', new.number, 'from', old.status, 'to', new.status));
    end if;
    if new.title is distinct from old.title then v_changed := array_append(v_changed, 'title'); end if;
    if new.customer_name is distinct from old.customer_name then v_changed := array_append(v_changed, 'customer_name'); end if;
    if new.customer_email is distinct from old.customer_email then v_changed := array_append(v_changed, 'customer_email'); end if;
    if new.notes is distinct from old.notes then v_changed := array_append(v_changed, 'notes'); end if;
    if new.valid_until is distinct from old.valid_until then v_changed := array_append(v_changed, 'valid_until'); end if;
    if cardinality(v_changed) > 0 then
      perform private.write_audit(new.organization_id, 'quote.updated', 'quote', new.id,
        jsonb_build_object('number', new.number, 'fields', to_jsonb(v_changed)));
    end if;
    return new;
  else
    if exists (select 1 from public.organizations where id = old.organization_id) then
      perform private.write_audit(old.organization_id, 'quote.deleted', 'quote', old.id,
        jsonb_build_object('number', old.number));
    end if;
    return old;
  end if;
end;
$$;

create trigger quotes_audit
  after insert or update or delete on public.quotes
  for each row execute function private.audit_quotes();

-- =============================================================================
-- RPCs
-- =============================================================================

-- Members: headline numbers for the dashboard. SECURITY INVOKER, so RLS
-- applies: other organizations' quotes are simply invisible.
create function public.quote_summary(p_organization_id uuid)
returns table (
  draft_count bigint,
  open_count bigint,
  open_total_minor bigint,
  won_month_count bigint,
  won_month_total_minor bigint,
  currency_code text
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    count(*) filter (where q.status = 'draft'),
    count(*) filter (where q.status = 'sent'),
    coalesce(sum(q.total_minor) filter (where q.status = 'sent' and q.currency_code = o.currency_code), 0)::bigint,
    count(*) filter (where q.status = 'accepted'
                       and q.responded_at >= (date_trunc('month', now() at time zone o.timezone) at time zone o.timezone)),
    coalesce(sum(q.total_minor) filter (where q.status = 'accepted'
                       and q.currency_code = o.currency_code
                       and q.responded_at >= (date_trunc('month', now() at time zone o.timezone) at time zone o.timezone)), 0)::bigint,
    o.currency_code
  from public.organizations o
  left join public.quotes q on q.organization_id = o.id
  where o.id = p_organization_id
  group by o.id, o.currency_code;
$$;

-- Public: a sent (or answered) quote by its key. Drafts are never visible.
create function public.get_public_quote(p_public_key text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'organization_name', o.name,
    'number', q.number,
    'title', q.title,
    'customer_name', q.customer_name,
    'notes', q.notes,
    'valid_until', q.valid_until,
    'currency_code', q.currency_code,
    'status', q.status,
    'subtotal_minor', q.subtotal_minor,
    'tax_minor', q.tax_minor,
    'total_minor', q.total_minor,
    'sent_at', q.sent_at,
    'responded_at', q.responded_at,
    'expired', q.status = 'sent' and q.valid_until is not null
               and q.valid_until < (now() at time zone o.timezone)::date,
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
               'description', i.description,
               'quantity', i.quantity,
               'unit_price_minor', i.unit_price_minor,
               'tax_rate_bp', i.tax_rate_bp,
               'subtotal_minor', i.subtotal_minor
             ) order by i.position, i.created_at)
      from public.quote_items i
      where i.quote_id = q.id
    ), '[]'::jsonb)
  )
  from public.quotes q
  join public.organizations o on o.id = q.organization_id
  where p_public_key ~ '^[0-9a-f]{32}$'
    and q.public_key = p_public_key
    and q.status <> 'draft';
$$;

-- Public: the customer accepts or declines a sent quote, once.
create function public.respond_to_quote(p_public_key text, p_accept boolean)
returns public.quote_status
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_quote public.quotes%rowtype;
  v_tz text;
  v_status public.quote_status := case when p_accept then 'accepted' else 'declined' end;
begin
  if p_public_key is null or p_public_key !~ '^[0-9a-f]{32}$' or p_accept is null then
    raise exception 'quote not found' using errcode = 'P0002';
  end if;

  select * into v_quote from public.quotes where public_key = p_public_key for update;
  if not found or v_quote.status = 'draft' then
    raise exception 'quote not found' using errcode = 'P0002';
  end if;
  if v_quote.status <> 'sent' then
    raise exception 'this quote has already been answered' using errcode = '55000';
  end if;

  select timezone into v_tz from public.organizations where id = v_quote.organization_id;
  if v_quote.valid_until is not null and v_quote.valid_until < (now() at time zone v_tz)::date then
    raise exception 'this quote has expired' using errcode = '55000';
  end if;

  update public.quotes set status = v_status where id = v_quote.id;
  return v_status;
end;
$$;

-- Revoke only this migration's functions: a blanket revoke would also undo
-- the public inquiry form grants from M1.
revoke execute on function
  public.quote_summary(uuid),
  public.get_public_quote(text),
  public.respond_to_quote(text, boolean),
  private.quotes_before_insert(),
  private.quotes_before_update(),
  private.quotes_sync_lead(),
  private.quote_items_guard(),
  private.quote_items_recalc(),
  private.audit_quotes()
from public, anon, authenticated;

grant execute on function public.quote_summary(uuid) to authenticated;

-- The only quote functions anonymous visitors can call.
grant execute on function public.get_public_quote(text) to anon, authenticated;
grant execute on function public.respond_to_quote(text, boolean) to anon, authenticated;
