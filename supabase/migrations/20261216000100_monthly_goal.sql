-- =============================================================================
-- Meridian — a monthly sales goal for the home hub
-- Owners set it; everyone in the organization sees progress towards it.
-- =============================================================================

alter table public.organizations
  add column monthly_goal_minor bigint check (monthly_goal_minor is null or monthly_goal_minor between 1 and 100000000000);

grant update (monthly_goal_minor) on table public.organizations to authenticated;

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
  if cardinality(v_changed) > 0 then
    perform private.write_audit(new.id, 'organization.updated', 'organization', new.id,
      jsonb_build_object('fields', to_jsonb(v_changed)));
  end if;
  return new;
end;
$$;
