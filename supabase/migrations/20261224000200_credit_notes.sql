-- =============================================================================
-- Credit notes.
--
-- A sent invoice can't be changed. To correct one (a discount afterwards, a
-- cancelled job) the business issues a credit note: a document of its own,
-- numbered in the same series, pointing at the invoice (credit_for). It
-- starts as a copy of the invoice's lines, which can be trimmed to credit
-- only part of it.
--
--   status 'issued'  a credit note given to the customer. Being a status of
--                    its own keeps credit notes out of unpaid and paid totals.
--   credited_minor   on the invoice: its issued credit notes. The customer
--                    owes total - paid - credited; once that is nothing, the
--                    invoice is settled (paid). Voiding the credit note
--                    reopens it.
-- =============================================================================

alter table public.invoices
  add column credit_for uuid,
  add column credited_minor bigint not null default 0 check (credited_minor >= 0),
  add constraint invoices_credit_for_same_org
    foreign key (credit_for, organization_id) references public.invoices (id, organization_id) on delete cascade,
  add constraint invoices_credit_not_itself check (credit_for is distinct from id);

create index invoices_credit_for_idx on public.invoices (credit_for) where credit_for is not null;

-- Numbering and status rules, now with credit notes: issued (numbered like
-- a sent invoice, without a due date), never sent or paid.
create or replace function private.invoices_before_update()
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

    -- Credit notes are issued; invoices are sent and paid.
    if (old.credit_for is null and new.status = 'issued')
       or (old.credit_for is not null and new.status in ('sent', 'paid')) then
      raise exception 'that status is not available for this document' using errcode = '23514';
    end if;

    if new.status = 'draft' and old.status not in ('sent', 'issued') then
      raise exception 'only a sent invoice can go back to draft' using errcode = '55000';
    end if;

    if new.status in ('paid', 'void') and old.number is null then
      raise exception 'send the invoice first, or delete the draft' using errcode = '55000';
    end if;

    if new.status in ('sent', 'issued') then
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
        if new.status = 'sent' and (new.due_date is null or new.due_date < v_today) then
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

-- A credit note is checked when it is issued: against a sent invoice, and
-- for no more than is left to credit on it.
create function private.invoices_credit_check()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  orig public.invoices;
begin
  if new.credit_for is not null and new.status = 'issued' and old.status <> 'issued' then
    select * into orig from public.invoices where id = new.credit_for for update;
    if orig.status not in ('sent', 'paid') then
      raise exception 'credit notes are for sent invoices' using errcode = '55000';
    end if;
    if new.total_minor > orig.total_minor - orig.credited_minor then
      raise exception 'that is more than what is left to credit on this invoice' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;

create trigger invoices_credit_check
  before update on public.invoices
  for each row execute function private.invoices_credit_check();

-- Payments and credit notes both settle an invoice: it can't go back to
-- draft or be voided with either, and stays paid while they cover it.
create or replace function private.invoices_lock_payment_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status <> 'draft' and new.deposit_percent is distinct from old.deposit_percent then
    raise exception 'invoice is locked: move it back to draft to edit it' using errcode = '55000';
  end if;
  if new.status is distinct from old.status then
    if new.status in ('draft', 'void') and old.paid_minor > 0 then
      raise exception 'this invoice has payments: remove them first' using errcode = '55000';
    end if;
    if new.status in ('draft', 'void') and old.credited_minor > 0 then
      raise exception 'this invoice has credit notes: void them first' using errcode = '55000';
    end if;
    if old.status = 'paid' and new.status = 'sent'
       and new.paid_minor + new.credited_minor > 0
       and new.paid_minor + new.credited_minor >= new.total_minor then
      if new.paid_minor > 0 then
        raise exception 'this invoice has payments: remove them first' using errcode = '55000';
      end if;
      raise exception 'this invoice has credit notes: void them first' using errcode = '55000';
    end if;
  end if;
  return new;
end;
$$;

-- When a credit note is issued, voided or taken back to draft, the invoice
-- it corrects follows: its credited amount, and paid once nothing is owed.
create function private.invoices_credit_sync()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  orig       public.invoices;
  v_credited bigint;
begin
  if new.credit_for is null or new.status is not distinct from old.status
     or (old.status <> 'issued' and new.status <> 'issued') then
    return null;
  end if;
  select * into orig from public.invoices where id = new.credit_for for update;
  if not found then
    return null;
  end if;
  select coalesce(sum(c.total_minor), 0) into v_credited
    from public.invoices c
   where c.credit_for = orig.id and c.status = 'issued';
  update public.invoices
     set credited_minor = v_credited,
         status = case
                    when orig.status = 'sent' and orig.paid_minor + v_credited >= orig.total_minor
                      then 'paid'::public.invoice_status
                    when orig.status = 'paid' and orig.paid_minor + v_credited < orig.total_minor
                         and orig.paid_minor + orig.credited_minor >= orig.total_minor
                      then 'sent'::public.invoice_status
                    else orig.status
                  end
   where id = orig.id;
  return null;
end;
$$;

create trigger invoices_credit_sync
  after update of status on public.invoices
  for each row execute function private.invoices_credit_sync();

-- A credit note for a sent invoice, starting as a copy of its lines (or
-- empty, when part of it was credited already).
create function public.create_credit_note(p_invoice_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  inv    public.invoices;
  v_note uuid;
begin
  select * into inv from public.invoices where id = p_invoice_id;
  if not found or not private.has_role(inv.organization_id, array['owner', 'admin', 'member']::public.org_role[]) then
    raise exception 'insufficient permissions' using errcode = '42501';
  end if;
  if inv.credit_for is not null or inv.status not in ('sent', 'paid') then
    raise exception 'credit notes are for sent invoices' using errcode = '55000';
  end if;
  if inv.credited_minor >= inv.total_minor then
    raise exception 'this invoice has been credited in full' using errcode = '55000';
  end if;

  insert into public.invoices (organization_id, contact_id, title, customer_name, customer_email, customer_address, credit_for)
  values (inv.organization_id, inv.contact_id,
          left('Credit note for INV-' || lpad(inv.number::text, 4, '0') || ': ' || inv.title, 200),
          inv.customer_name, inv.customer_email, inv.customer_address, inv.id)
  returning id into v_note;

  if inv.credited_minor = 0 then
    insert into public.invoice_items (organization_id, invoice_id, position, description, quantity, unit_price_minor, tax_rate_bp)
    select inv.organization_id, v_note, i.position, i.description, i.quantity, i.unit_price_minor, i.tax_rate_bp
      from public.invoice_items i
     where i.invoice_id = inv.id
     order by i.position, i.created_at;
  end if;
  return v_note;
end;
$$;

-- Correcting an invoice doesn't count towards the free plan's invoices.
create or replace function private.documents_this_month(p_organization_id uuid, p_kind text)
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_since timestamptz;
  v_count integer;
begin
  select pg_catalog.date_trunc('month', now() at time zone o.timezone) at time zone o.timezone
    into v_since
    from public.organizations o
   where o.id = p_organization_id;

  if p_kind = 'quote' then
    select count(*) into v_count
      from public.quotes q
     where q.organization_id = p_organization_id
       and q.created_at >= v_since
       and not exists (select 1 from private.sample_records s
                        where s.organization_id = p_organization_id and s.entity = 'quote' and s.entity_id = q.id);
  else
    select count(*) into v_count
      from public.invoices i
     where i.organization_id = p_organization_id
       and i.created_at >= v_since
       and i.credit_for is null
       and not exists (select 1 from private.sample_records s
                        where s.organization_id = p_organization_id and s.entity = 'invoice' and s.entity_id = i.id);
  end if;
  return v_count;
end;
$$;

create or replace function private.enforce_document_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kind  text := case tg_table_name when 'quotes' then 'quote' else 'invoice' end;
  v_limit integer := private.plan_document_limit(private.organization_plan(new.organization_id));
begin
  -- Correcting an invoice is never blocked by the plan.
  if tg_table_name = 'invoices' then
    if new.credit_for is not null then
      return new;
    end if;
  end if;
  if v_limit is null or private.early_access_until(new.organization_id) is not null then
    return new;
  end if;
  -- One insert at a time per business, so two at once can't both slip under.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('plan:' || v_kind || ':' || new.organization_id::text, 0));
  if private.documents_this_month(new.organization_id, v_kind) >= v_limit then
    if v_kind = 'quote' then
      raise exception 'the free plan includes 10 quotes a month' using errcode = 'P0001';
    else
      raise exception 'the free plan includes 10 invoices a month' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

-- What is owed leaves out credit notes too.
create or replace function private.invoice_payments_before_insert()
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
  if new.amount_minor > inv.total_minor - inv.paid_minor - inv.credited_minor then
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

create or replace function private.invoice_payments_sync()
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
                    when inv.status = 'sent' and v_paid + inv.credited_minor >= inv.total_minor then 'paid'::public.invoice_status
                    when inv.status = 'paid' and v_paid + inv.credited_minor < inv.total_minor and tg_op = 'DELETE' then 'sent'::public.invoice_status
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

create or replace function public.settle_invoice(p_invoice_id uuid, p_method text default null)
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
  v_left := inv.total_minor - inv.paid_minor - inv.credited_minor;
  if inv.status <> 'sent' or v_left <= 0 then
    raise exception 'payments can only be recorded on a sent, unpaid invoice' using errcode = '55000';
  end if;
  select (now() at time zone o.timezone)::date into v_today from public.organizations o where o.id = inv.organization_id;
  insert into public.invoice_payments (organization_id, invoice_id, amount_minor, paid_on, method)
  values (inv.organization_id, inv.id, v_left, v_today, p_method);
  return v_left;
end;
$$;

-- Public: deposit, payments and credit notes on a sent quote or invoice.
create or replace function public.get_public_balance(p_public_key text)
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
      'credited_minor', inv.credited_minor,
      'credit_for', (select o.number from public.invoices o where o.id = inv.credit_for),
      'payments', coalesce((select jsonb_agg(jsonb_build_object('paid_on', p.paid_on, 'amount_minor', p.amount_minor)
                                             order by p.paid_on, p.created_at)
                              from public.invoice_payments p where p.invoice_id = inv.id), '[]'::jsonb));
  end if;
  select * into q from public.quotes where public_key = p_public_key and status <> 'draft';
  if found then
    return jsonb_build_object('deposit_percent', q.deposit_percent, 'paid_minor', 0, 'credited_minor', 0,
                              'credit_for', null, 'payments', '[]'::jsonb);
  end if;
  return null;
end;
$$;

-- Unpaid and overdue leave out what was credited.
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
    coalesce(sum(i.total_minor - i.paid_minor - i.credited_minor) filter (where i.status = 'sent' and i.currency_code = o.currency_code), 0)::bigint,
    count(*) filter (where i.status = 'sent' and i.due_date < (now() at time zone o.timezone)::date),
    coalesce(sum(i.total_minor - i.paid_minor - i.credited_minor) filter (where i.status = 'sent' and i.currency_code = o.currency_code
                       and i.due_date < (now() at time zone o.timezone)::date), 0)::bigint,
    count(*) filter (where i.status = 'paid'
                       and i.paid_at >= (date_trunc('month', now() at time zone o.timezone) at time zone o.timezone)),
    -- Money received this month: payments recorded this month, plus whatever
    -- was left on invoices marked paid this month (credit notes aren't money).
    (coalesce(sum(greatest(0, i.total_minor - i.paid_minor - i.credited_minor)) filter (where i.status = 'paid' and i.currency_code = o.currency_code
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

  with real_documents as (
    select i.* from public.invoices i
     where i.organization_id = p_organization_id
       and not exists (select 1 from private.sample_records s
                        where s.organization_id = p_organization_id and s.entity = 'invoice' and s.entity_id = i.id)
  ), real_invoices as (
    select d.* from real_documents d where d.credit_for is null
  ), real_credits as (
    select d.* from real_documents d where d.credit_for is not null and d.status = 'issued'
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
                           + coalesce((select sum(greatest(0, i.total_minor - i.paid_minor - i.credited_minor)) from real_invoices i
                                        where i.status = 'paid'
                                          and pg_catalog.date_trunc('month', i.paid_at at time zone v_tz) = mo.m), 0),
               'invoiced_minor', coalesce((select sum(i.total_minor) from real_invoices i
                                            where i.status in ('sent', 'paid')
                                              and pg_catalog.date_trunc('month', i.sent_at at time zone v_tz) = mo.m), 0)
                               - coalesce((select sum(c.total_minor) from real_credits c
                                            where pg_catalog.date_trunc('month', c.sent_at at time zone v_tz) = mo.m), 0)
             ) order by mo.m)
        from months mo),
    'outstanding_minor', (select coalesce(sum(total_minor - paid_minor - credited_minor), 0) from real_invoices where status = 'sent'),
    'overdue_minor', (select coalesce(sum(total_minor - paid_minor - credited_minor), 0) from real_invoices
                       where status = 'sent' and due_date < (now() at time zone v_tz)::date),
    'quotes_sent', (select count(*) from real_quotes where status <> 'draft' and created_at >= v_start),
    'quotes_won', (select count(*) from real_quotes where status = 'accepted' and created_at >= v_start),
    'quotes_lost', (select count(*) from real_quotes where status = 'declined' and created_at >= v_start),
    'avg_days_to_paid', (select round(avg(extract(epoch from (paid_at - sent_at)) / 86400)::numeric, 1)
                           from real_invoices
                          where status = 'paid' and sent_at is not null and paid_at >= v_start),
    'top_customers', (
      select coalesce(jsonb_agg(t order by t.paid_minor desc), '[]'::jsonb)
        from (select i.customer_name as name, sum(greatest(0, i.total_minor - i.credited_minor)) as paid_minor, count(*) as invoices
                from real_invoices i
               where i.status = 'paid' and i.paid_at >= v_start and i.credited_minor < i.total_minor
               group by i.customer_name
               order by sum(greatest(0, i.total_minor - i.credited_minor)) desc
               limit 5) t),
    'people', case when v_plan = 'team' then (
      select coalesce(jsonb_agg(p order by p.won_minor desc, p.name), '[]'::jsonb)
        from (select m.user_id,
                     coalesce(nullif(pr.display_name, ''), 'Team member') as name,
                     (select count(*) from real_quotes q where q.created_by = m.user_id and q.status <> 'draft' and q.created_at >= v_start) as quotes_sent,
                     (select count(*) from real_quotes q where q.created_by = m.user_id and q.status = 'accepted' and q.created_at >= v_start) as quotes_won,
                     (select coalesce(sum(q.total_minor), 0) from real_quotes q where q.created_by = m.user_id and q.status = 'accepted' and q.created_at >= v_start) as won_minor,
                     (select coalesce(sum(greatest(0, i.total_minor - i.credited_minor)), 0) from real_invoices i where i.created_by = m.user_id and i.status = 'paid' and i.paid_at >= v_start) as paid_minor
                from public.organization_memberships m
                left join public.profiles pr on pr.id = m.user_id
               where m.organization_id = p_organization_id) p)
      end
  ) into v_out;
  return v_out;
end;
$$;

revoke all on function
  private.invoices_credit_check(),
  private.invoices_credit_sync(),
  public.create_credit_note(uuid)
from public, anon, authenticated;
grant execute on function public.create_credit_note(uuid) to authenticated;
