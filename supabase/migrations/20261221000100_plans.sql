-- =============================================================================
-- Meridian — plans (Free, Pro, Team)
--
-- Every business starts on Free. Paying through Stripe moves it to Pro or
-- Team. The subscription lives in organization_billing, which only the server
-- writes (with the service role, after checking with Stripe); members can
-- read it. The plan in force is computed by private.organization_plan, which
-- allows three days' grace after a period ends so a late renewal never locks
-- anyone out.
--
--   Free: 10 quotes and 10 invoices a month, 1 person, "Sent with Meridian"
--   Pro:  unlimited documents, 3 people, brand colour, pay-online button,
--         insights
--   Team: Pro, plus 15 people, results per person and the activity log
--
-- Existing data is never removed when a plan ends: people and documents
-- stay; only new ones are limited.
--
-- The Terms promised 30 days' notice before paid plans: businesses that
-- existed when this migration ran keep early access (no Free limits) for 30
-- days after it.
-- =============================================================================

create table private.plan_launch (
  id         boolean primary key default true check (id),
  started_at timestamptz not null default now()
);
insert into private.plan_launch default values;

-- Until when a business keeps early access; null if it doesn't.
create function private.early_access_until(p_organization_id uuid)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select l.started_at + interval '30 days'
    from private.plan_launch l
    join public.organizations o on o.id = p_organization_id
   where o.created_at < l.started_at
     and now() < l.started_at + interval '30 days';
$$;

create table public.organization_billing (
  organization_id        uuid primary key references public.organizations (id) on delete cascade,
  plan                   text not null check (plan in ('pro', 'team')),
  -- Stripe's subscription status: active, trialing, past_due, canceled, ...
  status                 text not null check (char_length(status) between 1 and 40),
  current_period_end     timestamptz,
  cancel_at_period_end   boolean not null default false,
  stripe_customer_id     text check (stripe_customer_id is null or stripe_customer_id ~ '^cus_[A-Za-z0-9]+$'),
  stripe_subscription_id text unique check (stripe_subscription_id is null or stripe_subscription_id ~ '^sub_[A-Za-z0-9]+$'),
  updated_at             timestamptz not null default now()
);

alter table public.organization_billing enable row level security;

create policy organization_billing_select on public.organization_billing
  for select to authenticated
  using ((select private.is_member(organization_id)));

revoke all on table public.organization_billing from anon, authenticated;
grant select on table public.organization_billing to authenticated;
grant select, insert, update, delete on table public.organization_billing to service_role;

-- -----------------------------------------------------------------------------
-- The plan in force: 'free', 'pro' or 'team'.
-- -----------------------------------------------------------------------------
create function private.organization_plan(p_organization_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select b.plan
       from public.organization_billing b
      where b.organization_id = p_organization_id
        and b.status in ('active', 'trialing', 'past_due')
        and (b.current_period_end is null or b.current_period_end > now() - interval '3 days')),
    'free');
$$;

create function private.plan_member_limit(p_plan text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case p_plan when 'team' then 15 when 'pro' then 3 else 1 end;
$$;

-- Quotes and invoices a month; null means unlimited.
create function private.plan_document_limit(p_plan text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case when p_plan in ('pro', 'team') then null else 10 end;
$$;

-- Quotes or invoices created since the start of this month in the business's
-- own timezone. Example data doesn't count.
create function private.documents_this_month(p_organization_id uuid, p_kind text)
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
       and not exists (select 1 from private.sample_records s
                        where s.organization_id = p_organization_id and s.entity = 'invoice' and s.entity_id = i.id);
  end if;
  return v_count;
end;
$$;

-- People in the business plus open invitations.
create function private.seats_used(p_organization_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select (select count(*)::integer from public.organization_memberships m where m.organization_id = p_organization_id)
       + (select count(*)::integer from public.organization_invitations i
           where i.organization_id = p_organization_id
             and i.accepted_at is null and i.revoked_at is null and i.expires_at > now());
$$;

-- -----------------------------------------------------------------------------
-- Limits
-- -----------------------------------------------------------------------------
create function private.enforce_document_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kind  text := case tg_table_name when 'quotes' then 'quote' else 'invoice' end;
  v_limit integer := private.plan_document_limit(private.organization_plan(new.organization_id));
begin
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

create trigger quotes_plan_limit
  before insert on public.quotes
  for each row execute function private.enforce_document_limit();

create trigger invoices_plan_limit
  before insert on public.invoices
  for each row execute function private.enforce_document_limit();

-- Invitations count towards the plan's people, so an invite can always be
-- accepted. Joining is checked again in case the plan ended in between.
create function private.enforce_seat_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_plan  text := private.organization_plan(new.organization_id);
  v_limit integer := private.plan_member_limit(v_plan);
  v_used  integer;
begin
  if private.early_access_until(new.organization_id) is not null then
    return new;
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('plan:seats:' || new.organization_id::text, 0));
  if tg_table_name = 'organization_invitations' then
    v_used := private.seats_used(new.organization_id);
  else
    -- The person joining by invitation already holds a seat through it.
    v_used := (select count(*)::integer from public.organization_memberships m where m.organization_id = new.organization_id);
  end if;
  if v_used >= v_limit then
    if v_plan = 'free' then
      raise exception 'the free plan is for one person: upgrade to add your team' using errcode = 'P0001';
    elsif v_plan = 'pro' then
      raise exception 'pro includes 3 people: move to team for up to 15' using errcode = 'P0001';
    else
      raise exception 'team includes 15 people' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

create trigger organization_invitations_plan_limit
  before insert on public.organization_invitations
  for each row execute function private.enforce_seat_limit();

create trigger organization_memberships_plan_limit
  before insert on public.organization_memberships
  for each row execute function private.enforce_seat_limit();

-- -----------------------------------------------------------------------------
-- For members: the plan, what it includes and what's used this month.
-- -----------------------------------------------------------------------------
create function public.get_organization_plan(p_organization_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_plan  text;
  v_early timestamptz;
  b       public.organization_billing;
begin
  if not private.is_member(p_organization_id) then
    return null;
  end if;
  v_plan := private.organization_plan(p_organization_id);
  v_early := private.early_access_until(p_organization_id);
  select * into b from public.organization_billing where organization_id = p_organization_id;
  return jsonb_build_object(
    'plan', v_plan,
    'status', b.status,
    'subscribed_plan', b.plan,
    'current_period_end', b.current_period_end,
    'cancel_at_period_end', coalesce(b.cancel_at_period_end, false),
    'has_customer', b.stripe_customer_id is not null,
    'early_access_until', v_early,
    'member_limit', case when v_early is null then private.plan_member_limit(v_plan) end,
    'document_limit', case when v_early is null then private.plan_document_limit(v_plan) end,
    'seats_used', private.seats_used(p_organization_id),
    'quotes_this_month', private.documents_this_month(p_organization_id, 'quote'),
    'invoices_this_month', private.documents_this_month(p_organization_id, 'invoice')
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- Pro: brand colour on what customers see, and a pay-online button on
-- invoices that opens the business's own payment link (Stripe, PayPal, ...).
-- -----------------------------------------------------------------------------
alter table public.organizations
  add column brand_color text check (brand_color is null or brand_color ~ '^#[0-9a-f]{6}$'),
  add column payment_link text check (payment_link is null
                                      or (char_length(payment_link) <= 500 and payment_link ~ '^https://[^\s<>"]+$'));

grant update (brand_color, payment_link) on table public.organizations to authenticated;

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
  if new.business_address is distinct from old.business_address then v_changed := array_append(v_changed, 'business_address'); end if;
  if new.tax_id is distinct from old.tax_id then v_changed := array_append(v_changed, 'tax_id'); end if;
  if new.contact_phone is distinct from old.contact_phone then v_changed := array_append(v_changed, 'contact_phone'); end if;
  if new.contact_email is distinct from old.contact_email then v_changed := array_append(v_changed, 'contact_email'); end if;
  if new.monthly_goal_minor is distinct from old.monthly_goal_minor then v_changed := array_append(v_changed, 'monthly_goal_minor'); end if;
  if new.logo is distinct from old.logo then v_changed := array_append(v_changed, 'logo'); end if;
  if new.quote_default_notes is distinct from old.quote_default_notes then v_changed := array_append(v_changed, 'quote_default_notes'); end if;
  if new.invoice_default_notes is distinct from old.invoice_default_notes then v_changed := array_append(v_changed, 'invoice_default_notes'); end if;
  if new.quote_valid_days is distinct from old.quote_valid_days then v_changed := array_append(v_changed, 'quote_valid_days'); end if;
  if new.brand_color is distinct from old.brand_color then v_changed := array_append(v_changed, 'brand_color'); end if;
  if new.payment_link is distinct from old.payment_link then v_changed := array_append(v_changed, 'payment_link'); end if;
  if cardinality(v_changed) > 0 then
    perform private.write_audit(new.id, 'organization.updated', 'organization', new.id,
      jsonb_build_object('fields', to_jsonb(v_changed)));
  end if;
  return new;
end;
$$;

-- Public: how a sent quote or invoice should look. Free documents say "Sent
-- with Meridian"; paid ones carry the business's colour, and invoices its
-- payment link. Nothing for drafts or unknown keys.
create function public.get_public_branding(p_public_key text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_org     uuid;
  v_invoice boolean := false;
  v_paid    boolean;
  o         public.organizations;
begin
  if p_public_key is null or p_public_key !~ '^[0-9a-f]{32}$' then
    return null;
  end if;
  select q.organization_id into v_org from public.quotes q where q.public_key = p_public_key and q.status <> 'draft';
  if v_org is null then
    select i.organization_id into v_org from public.invoices i
     where i.public_key = p_public_key and i.status in ('sent', 'paid');
    v_invoice := v_org is not null;
  end if;
  if v_org is null then
    return null;
  end if;
  select * into o from public.organizations where id = v_org;
  v_paid := private.organization_plan(v_org) <> 'free';
  return jsonb_build_object(
    'sent_with', not v_paid,
    'brand_color', case when v_paid then o.brand_color end,
    'payment_link', case when v_paid and v_invoice then o.payment_link end
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- Pro: insights. Money in by month, what's outstanding, how often quotes are
-- won, how long customers take to pay and the best customers. Team adds the
-- same per person. Null for non-members and businesses on Free.
-- -----------------------------------------------------------------------------
create function public.get_insights(p_organization_id uuid)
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
               'paid_minor', coalesce((select sum(i.total_minor) from real_invoices i
                                        where i.status = 'paid'
                                          and pg_catalog.date_trunc('month', i.paid_at at time zone v_tz) = mo.m), 0),
               'invoiced_minor', coalesce((select sum(i.total_minor) from real_invoices i
                                            where i.status in ('sent', 'paid')
                                              and pg_catalog.date_trunc('month', i.sent_at at time zone v_tz) = mo.m), 0)
             ) order by mo.m)
        from months mo),
    'outstanding_minor', (select coalesce(sum(total_minor), 0) from real_invoices where status = 'sent'),
    'overdue_minor', (select coalesce(sum(total_minor), 0) from real_invoices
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

revoke all on table private.plan_launch from public, anon, authenticated;

revoke execute on function
  private.early_access_until(uuid),
  private.organization_plan(uuid),
  private.plan_member_limit(text),
  private.plan_document_limit(text),
  private.documents_this_month(uuid, text),
  private.seats_used(uuid),
  public.get_organization_plan(uuid),
  public.get_public_branding(text),
  public.get_insights(uuid)
from public, anon, authenticated;

grant execute on function public.get_organization_plan(uuid) to authenticated;
grant execute on function public.get_insights(uuid) to authenticated;
grant execute on function public.get_public_branding(text) to anon, authenticated;
