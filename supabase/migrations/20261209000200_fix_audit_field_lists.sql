-- =============================================================================
-- Fix: audit triggers failed on edits
--
-- `text[] || 'literal'` makes PostgreSQL read the literal as an array, so every
-- update that changed a name, email, phone, company, message, currency or
-- timezone raised "malformed array literal" and was rolled back. Status
-- changes were not affected. Same functions, now using array_append().
-- =============================================================================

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
  if cardinality(v_changed) > 0 then
    perform private.write_audit(new.id, 'organization.updated', 'organization', new.id,
      jsonb_build_object('fields', to_jsonb(v_changed)));
  end if;
  return new;
end;
$$;

create or replace function private.audit_contacts()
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
    if new.name is distinct from old.name then v_changed := array_append(v_changed, 'name'); end if;
    if new.email is distinct from old.email then v_changed := array_append(v_changed, 'email'); end if;
    if new.phone is distinct from old.phone then v_changed := array_append(v_changed, 'phone'); end if;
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

create or replace function private.audit_leads()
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
    if new.name is distinct from old.name then v_changed := array_append(v_changed, 'name'); end if;
    if new.email is distinct from old.email then v_changed := array_append(v_changed, 'email'); end if;
    if new.phone is distinct from old.phone then v_changed := array_append(v_changed, 'phone'); end if;
    if new.company is distinct from old.company then v_changed := array_append(v_changed, 'company'); end if;
    if new.message is distinct from old.message then v_changed := array_append(v_changed, 'message'); end if;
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
