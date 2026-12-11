-- =============================================================================
-- Part payments and deposits.
--
--   invoice_payments  money received against a sent invoice: amount, date,
--                     how it was paid. Recorded by the business; the invoice's
--                     paid_minor follows, and it is marked paid once the
--                     payments cover the total (and unpaid again if one is
--                     removed).
--   deposit_percent   on quotes and invoices: the share asked for upfront.
--                     An invoice made from a quote keeps it. The customer sees
--                     the deposit as the amount due first.
--
-- An invoice with payments can't go back to draft or be voided: remove the
-- payments first.
-- =============================================================================

alter table public.invoices
  add column paid_minor bigint not null default 0 check (paid_minor >= 0),
  add column deposit_percent smallint check (deposit_percent between 1 and 99);

alter table public.quotes
  add column deposit_percent smallint check (deposit_percent between 1 and 99);

grant insert (deposit_percent), update (deposit_percent) on table public.invoices to authenticated;
grant update (deposit_percent) on table public.quotes to authenticated;

-- Deposits are part of what was sent: locked like the rest.
create function private.invoices_lock_payment_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status <> 'draft' and new.deposit_percent is distinct from old.deposit_percent then
    raise exception 'invoice is locked: move it back to draft to edit it' using errcode = '55000';
  end if;
  -- Paid in full by recorded payments stays paid until one is removed.
  if old.paid_minor > 0 and new.status is distinct from old.status
     and (new.status in ('draft', 'void') or (new.status = 'sent' and new.paid_minor >= new.total_minor)) then
    raise exception 'this invoice has payments: remove them first' using errcode = '55000';
  end if;
  return new;
end;
$$;

create trigger invoices_lock_payment_fields
  before update on public.invoices
  for each row execute function private.invoices_lock_payment_fields();

create function private.quotes_lock_deposit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status <> 'draft' and new.deposit_percent is distinct from old.deposit_percent then
    raise exception 'quote is locked: move it back to draft to edit it' using errcode = '55000';
  end if;
  return new;
end;
$$;

create trigger quotes_lock_deposit
  before update on public.quotes
  for each row execute function private.quotes_lock_deposit();

-- -----------------------------------------------------------------------------
-- Payments
-- -----------------------------------------------------------------------------
create table public.invoice_payments (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  invoice_id      uuid not null,
  amount_minor    bigint not null check (amount_minor > 0 and amount_minor <= 100000000000),
  paid_on         date not null,
  method          text check (method in ('bank', 'cash', 'card', 'other')),
  note            text check (note is null or char_length(note) <= 200),
  created_by      uuid references auth.users (id) on delete set null,
  created_at      timestamptz not null default now(),
  constraint invoice_payments_invoice_same_org
    foreign key (invoice_id, organization_id)
    references public.invoices (id, organization_id)
    on delete cascade
);

create index invoice_payments_invoice_idx on public.invoice_payments (invoice_id, paid_on);
create index invoice_payments_org_paid_on_idx on public.invoice_payments (organization_id, paid_on);

alter table public.invoice_payments enable row level security;

create policy invoice_payments_select_member on public.invoice_payments
  for select to authenticated
  using ((select private.is_member(organization_id)));

create policy invoice_payments_insert_writer on public.invoice_payments
  for insert to authenticated
  with check ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])));

create policy invoice_payments_delete_writer on public.invoice_payments
  for delete to authenticated
  using ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])));

revoke all on table public.invoice_payments from anon, authenticated;
grant select, delete on table public.invoice_payments to authenticated;
grant insert (organization_id, invoice_id, amount_minor, paid_on, method, note) on table public.invoice_payments to authenticated;

-- A payment goes on a sent invoice, for no more than is still owed, and not
-- in the future.
create function private.invoice_payments_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  inv     public.invoices;
  v_today date;
begin
  select * into inv from public.invoices where id = new.invoice_id and organization_id = new.organization_id for update;
  if not found then
    raise exception 'invoice not found' using errcode = 'P0002';
  end if;
  if inv.status <> 'sent' then
    raise exception 'payments can only be recorded on a sent, unpaid invoice' using errcode = '55000';
  end if;
  if new.amount_minor > inv.total_minor - inv.paid_minor then
    raise exception 'that is more than what is still owed' using errcode = '23514';
  end if;
  select (now() at time zone o.timezone)::date into v_today from public.organizations o where o.id = new.organization_id;
  if new.paid_on > v_today then
    raise exception 'a payment date cannot be in the future' using errcode = '23514';
  end if;
  if new.paid_on < v_today - 3650 then
    raise exception 'choose a payment date in the last ten years' using errcode = '23514';
  end if;
  new.note := nullif(btrim(new.note), '');
  new.created_by := auth.uid();
  new.created_at := now();
  return new;
end;
$$;

create trigger invoice_payments_before_insert
  before insert on public.invoice_payments
  for each row execute function private.invoice_payments_before_insert();

-- Keep the invoice's paid amount and status in step with its payments.
create function private.invoice_payments_sync()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invoice uuid := coalesce(new.invoice_id, old.invoice_id);
  v_paid    bigint;
  inv       public.invoices;
begin
  select coalesce(sum(p.amount_minor), 0) into v_paid from public.invoice_payments p where p.invoice_id = v_invoice;
  select * into inv from public.invoices where id = v_invoice;
  if not found then
    return null;
  end if;
  update public.invoices
     set paid_minor = v_paid,
         status = case
                    when inv.status = 'sent' and v_paid >= inv.total_minor then 'paid'::public.invoice_status
                    when inv.status = 'paid' and v_paid < inv.total_minor and tg_op = 'DELETE' then 'sent'::public.invoice_status
                    else inv.status
                  end
   where id = v_invoice;
  if tg_op = 'INSERT' then
    perform private.write_audit(new.organization_id, 'invoice.payment_recorded', 'invoice', new.invoice_id,
      jsonb_build_object('number', inv.number, 'amount_minor', new.amount_minor, 'currency', inv.currency_code));
  else
    perform private.write_audit(old.organization_id, 'invoice.payment_removed', 'invoice', old.invoice_id,
      jsonb_build_object('number', inv.number, 'amount_minor', old.amount_minor, 'currency', inv.currency_code));
  end if;
  return null;
end;
$$;

create trigger invoice_payments_sync
  after insert or delete on public.invoice_payments
  for each row execute function private.invoice_payments_sync();

-- Removing a payment is only for sent or paid invoices (not void).
create function private.invoice_payments_before_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.invoices i where i.id = old.invoice_id and i.status not in ('sent', 'paid')) then
    raise exception 'payments on this invoice can no longer be changed' using errcode = '55000';
  end if;
  return old;
end;
$$;

create trigger invoice_payments_before_delete
  before delete on public.invoice_payments
  for each row execute function private.invoice_payments_before_delete();

-- "Paid in full": record whatever is still owed as one payment today.
create function public.settle_invoice(p_invoice_id uuid, p_method text default null)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  inv     public.invoices;
  v_left  bigint;
  v_today date;
begin
  select * into inv from public.invoices where id = p_invoice_id;
  if not found or not private.has_role(inv.organization_id, array['owner', 'admin', 'member']::public.org_role[]) then
    raise exception 'insufficient permissions' using errcode = '42501';
  end if;
  v_left := inv.total_minor - inv.paid_minor;
  if inv.status <> 'sent' or v_left <= 0 then
    raise exception 'payments can only be recorded on a sent, unpaid invoice' using errcode = '55000';
  end if;
  select (now() at time zone o.timezone)::date into v_today from public.organizations o where o.id = inv.organization_id;
  insert into public.invoice_payments (organization_id, invoice_id, amount_minor, paid_on, method)
  values (inv.organization_id, inv.id, v_left, v_today, p_method);
  return v_left;
end;
$$;

-- An invoice made from a quote keeps its deposit.
create or replace function public.create_invoice_from_quote(p_quote_id uuid)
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

  insert into public.invoices (organization_id, quote_id, contact_id, title, customer_name, customer_email, deposit_percent)
  values (v_quote.organization_id, v_quote.id, v_quote.contact_id, v_quote.title, v_quote.customer_name, v_quote.customer_email,
          v_quote.deposit_percent)
  returning id into v_invoice;

  insert into public.invoice_items (organization_id, invoice_id, position, description, quantity, unit_price_minor, tax_rate_bp)
  select v_quote.organization_id, v_invoice, i.position, i.description, i.quantity, i.unit_price_minor, i.tax_rate_bp
  from public.quote_items i
  where i.quote_id = v_quote.id
  order by i.position, i.created_at;

  return v_invoice;
end;
$$;

-- Public: the deposit and payments on a sent quote or invoice, by its key.
-- What the customer sees: amounts and dates only.
create function public.get_public_balance(p_public_key text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  q   public.quotes;
  inv public.invoices;
begin
  if p_public_key is null or p_public_key !~ '^[0-9a-f]{32}$' then
    return null;
  end if;
  select * into inv from public.invoices where public_key = p_public_key and status <> 'draft';
  if found then
    return jsonb_build_object(
      'deposit_percent', inv.deposit_percent,
      'paid_minor', inv.paid_minor,
      'payments', coalesce((select jsonb_agg(jsonb_build_object('paid_on', p.paid_on, 'amount_minor', p.amount_minor)
                                             order by p.paid_on, p.created_at)
                              from public.invoice_payments p where p.invoice_id = inv.id), '[]'::jsonb));
  end if;
  select * into q from public.quotes where public_key = p_public_key and status <> 'draft';
  if found then
    return jsonb_build_object('deposit_percent', q.deposit_percent, 'paid_minor', 0, 'payments', '[]'::jsonb);
  end if;
  return null;
end;
$$;

create or replace function public.invoice_summary(p_organization_id uuid)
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
    coalesce(sum(i.total_minor - i.paid_minor) filter (where i.status = 'sent' and i.currency_code = o.currency_code), 0)::bigint,
    count(*) filter (where i.status = 'sent' and i.due_date < (now() at time zone o.timezone)::date),
    coalesce(sum(i.total_minor - i.paid_minor) filter (where i.status = 'sent' and i.currency_code = o.currency_code
                       and i.due_date < (now() at time zone o.timezone)::date), 0)::bigint,
    count(*) filter (where i.status = 'paid'
                       and i.paid_at >= (date_trunc('month', now() at time zone o.timezone) at time zone o.timezone)),
    -- Money received this month: payments recorded this month, plus whatever
    -- was left on invoices marked paid this month.
    (coalesce(sum(i.total_minor - i.paid_minor) filter (where i.status = 'paid' and i.currency_code = o.currency_code
                       and i.paid_at >= (date_trunc('month', now() at time zone o.timezone) at time zone o.timezone)), 0)
     + coalesce((select sum(p.amount_minor)
                   from public.invoice_payments p
                   join public.invoices pi on pi.id = p.invoice_id
                  where p.organization_id = o.id
                    and pi.currency_code = o.currency_code
                    and p.paid_on >= date_trunc('month', now() at time zone o.timezone)::date), 0))::bigint,
    o.currency_code
  from public.organizations o
  left join public.invoices i on i.organization_id = o.id
  where o.id = p_organization_id
  group by o.id, o.currency_code;
$$;

create or replace function public.get_insights(p_organization_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_plan  text;
  v_tz    text;
  v_start timestamptz;
  v_out   jsonb;
begin
  if not private.is_member(p_organization_id) then
    return null;
  end if;
  v_plan := private.organization_plan(p_organization_id);
  if v_plan = 'free' then
    return null;
  end if;
  select o.timezone into v_tz from public.organizations o where o.id = p_organization_id;
  v_start := (pg_catalog.date_trunc('month', now() at time zone v_tz) - interval '11 months') at time zone v_tz;

  with real_invoices as (
    select i.* from public.invoices i
     where i.organization_id = p_organization_id
       and not exists (select 1 from private.sample_records s
                        where s.organization_id = p_organization_id and s.entity = 'invoice' and s.entity_id = i.id)
  ), real_quotes as (
    select q.* from public.quotes q
     where q.organization_id = p_organization_id
       and not exists (select 1 from private.sample_records s
                        where s.organization_id = p_organization_id and s.entity = 'quote' and s.entity_id = q.id)
  ), months as (
    select pg_catalog.generate_series(
             pg_catalog.date_trunc('month', now() at time zone v_tz) - interval '11 months',
             pg_catalog.date_trunc('month', now() at time zone v_tz),
             interval '1 month') as m
  )
  select jsonb_build_object(
    'months', (
      select jsonb_agg(jsonb_build_object(
               'month', pg_catalog.to_char(mo.m, 'YYYY-MM'),
               'paid_minor', coalesce((select sum(p.amount_minor) from public.invoice_payments p
                                         join real_invoices i on i.id = p.invoice_id
                                        where pg_catalog.date_trunc('month', p.paid_on::timestamp) = mo.m), 0)
                           + coalesce((select sum(i.total_minor - i.paid_minor) from real_invoices i
                                        where i.status = 'paid'
                                          and pg_catalog.date_trunc('month', i.paid_at at time zone v_tz) = mo.m), 0),
               'invoiced_minor', coalesce((select sum(i.total_minor) from real_invoices i
                                            where i.status in ('sent', 'paid')
                                              and pg_catalog.date_trunc('month', i.sent_at at time zone v_tz) = mo.m), 0)
             ) order by mo.m)
        from months mo),
    'outstanding_minor', (select coalesce(sum(total_minor - paid_minor), 0) from real_invoices where status = 'sent'),
    'overdue_minor', (select coalesce(sum(total_minor - paid_minor), 0) from real_invoices
                       where status = 'sent' and due_date < (now() at time zone v_tz)::date),
    'quotes_sent', (select count(*) from real_quotes where status <> 'draft' and created_at >= v_start),
    'quotes_won', (select count(*) from real_quotes where status = 'accepted' and created_at >= v_start),
    'quotes_lost', (select count(*) from real_quotes where status = 'declined' and created_at >= v_start),
    'avg_days_to_paid', (select round(avg(extract(epoch from (paid_at - sent_at)) / 86400)::numeric, 1)
                           from real_invoices
                          where status = 'paid' and sent_at is not null and paid_at >= v_start),
    'top_customers', (
      select coalesce(jsonb_agg(t order by t.paid_minor desc), '[]'::jsonb)
        from (select i.customer_name as name, sum(i.total_minor) as paid_minor, count(*) as invoices
                from real_invoices i
               where i.status = 'paid' and i.paid_at >= v_start
               group by i.customer_name
               order by sum(i.total_minor) desc
               limit 5) t),
    'people', case when v_plan = 'team' then (
      select coalesce(jsonb_agg(p order by p.won_minor desc, p.name), '[]'::jsonb)
        from (select m.user_id,
                     coalesce(nullif(pr.display_name, ''), 'Team member') as name,
                     (select count(*) from real_quotes q where q.created_by = m.user_id and q.status <> 'draft' and q.created_at >= v_start) as quotes_sent,
                     (select count(*) from real_quotes q where q.created_by = m.user_id and q.status = 'accepted' and q.created_at >= v_start) as quotes_won,
                     (select coalesce(sum(q.total_minor), 0) from real_quotes q where q.created_by = m.user_id and q.status = 'accepted' and q.created_at >= v_start) as won_minor,
                     (select coalesce(sum(i.total_minor), 0) from real_invoices i where i.created_by = m.user_id and i.status = 'paid' and i.paid_at >= v_start) as paid_minor
                from public.organization_memberships m
                left join public.profiles pr on pr.id = m.user_id
               where m.organization_id = p_organization_id) p)
      end
  ) into v_out;
  return v_out;
end;
$$;

revoke all on function
  private.invoices_lock_payment_fields(),
  private.quotes_lock_deposit(),
  private.invoice_payments_before_insert(),
  private.invoice_payments_sync(),
  private.invoice_payments_before_delete(),
  public.settle_invoice(uuid, text),
  public.get_public_balance(text)
from public, anon, authenticated;
grant execute on function public.settle_invoice(uuid, text) to authenticated;
grant execute on function public.get_public_balance(text) to anon, authenticated;
