-- =============================================================================
-- Early access: everything included until paid plans start.
--
-- Payments can't be switched on yet, so a business that reached a Free limit
-- would have no way past it. Until paid plans start, every business gets
-- everything in Team, free. Quotes and invoices keep the small "Sent with
-- Meridian" line: taking it off stays a perk of paying.
--
-- To start paid plans (a later migration):
--   update private.plan_launch set started_at = now();
-- Businesses that exist then keep Team for 30 days, as the Terms promise,
-- then move to Free unless they pick a plan.
-- =============================================================================

alter table private.plan_launch
  alter column started_at drop not null,
  alter column started_at drop default;

update private.plan_launch set started_at = null;

-- The paid plan a business is subscribed to; null if none is in force.
create function private.subscribed_plan(p_organization_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select b.plan
    from public.organization_billing b
   where b.organization_id = p_organization_id
     and b.status in ('active', 'trialing', 'past_due')
     and (b.current_period_end is null or b.current_period_end > now() - interval '3 days');
$$;

-- Whether paid plans have started.
create function private.plans_launched()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from private.plan_launch where started_at is not null);
$$;

-- Early access: before paid plans start, and for 30 days after for
-- businesses that already existed.
create function private.in_early_access(p_organization_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not private.plans_launched()
      or private.early_access_until(p_organization_id) is not null;
$$;

-- The plan in force: a subscription first, then early access (Team), else Free.
create or replace function private.organization_plan(p_organization_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    private.subscribed_plan(p_organization_id),
    case when private.in_early_access(p_organization_id) then 'team' end,
    'free');
$$;

create or replace function public.get_organization_plan(p_organization_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_plan  text;
  v_sub   text;
  v_early timestamptz;
  b       public.organization_billing;
begin
  if not private.is_member(p_organization_id) then
    return null;
  end if;
  v_plan := private.organization_plan(p_organization_id);
  v_sub := private.subscribed_plan(p_organization_id);
  v_early := private.early_access_until(p_organization_id);
  select * into b from public.organization_billing where organization_id = p_organization_id;
  return jsonb_build_object(
    'plan', v_plan,
    'status', b.status,
    'subscribed_plan', b.plan,
    'current_period_end', b.current_period_end,
    'cancel_at_period_end', coalesce(b.cancel_at_period_end, false),
    'has_customer', b.stripe_customer_id is not null,
    'launched', private.plans_launched(),
    'early_access', v_sub is null and private.in_early_access(p_organization_id),
    'early_access_until', v_early,
    'member_limit', case when v_early is null then private.plan_member_limit(v_plan) end,
    'document_limit', case when v_early is null then private.plan_document_limit(v_plan) end,
    'seats_used', private.seats_used(p_organization_id),
    'quotes_this_month', private.documents_this_month(p_organization_id, 'quote'),
    'invoices_this_month', private.documents_this_month(p_organization_id, 'invoice')
  );
end;
$$;

-- What customers see: early access shows the brand colour and payment link,
-- and only a subscription takes off the "Sent with Meridian" line.
create or replace function public.get_public_branding(p_public_key text)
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
    'sent_with', private.subscribed_plan(v_org) is null,
    'brand_color', case when v_paid then o.brand_color end,
    'payment_link', case when v_paid and v_invoice then o.payment_link end
  );
end;
$$;

revoke all on function
  private.subscribed_plan(uuid),
  private.plans_launched(),
  private.in_early_access(uuid)
from public, anon, authenticated;
