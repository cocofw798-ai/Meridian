-- =============================================================================
-- Meridian — business details on quotes and invoices
--
-- Most European invoices must show the seller's address and VAT or company
-- number, and for business customers the customer's address. The business
-- sets its details once in Settings; they appear on every public quote and
-- invoice. Invoices get a customer address, locked once sent like the rest.
-- =============================================================================

alter table public.organizations
  add column business_address text check (business_address is null or char_length(business_address) <= 500),
  add column tax_id text check (tax_id is null or char_length(tax_id) <= 50),
  add column contact_phone text check (contact_phone is null or char_length(contact_phone) <= 50),
  add column contact_email text check (contact_email is null or char_length(contact_email) <= 254);

grant update (business_address, tax_id, contact_phone, contact_email) on table public.organizations to authenticated;

alter table public.invoices
  add column customer_address text check (customer_address is null or char_length(customer_address) <= 500);

grant insert (customer_address), update (customer_address) on table public.invoices to authenticated;

-- Sent invoices are locked: the address follows the same rule as the other fields.
create function private.invoices_lock_customer_address()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status <> 'draft' and new.customer_address is distinct from old.customer_address then
    raise exception 'invoice is locked: move it back to draft to edit it' using errcode = '55000';
  end if;
  return new;
end;
$$;

create trigger invoices_lock_customer_address
  before update on public.invoices
  for each row execute function private.invoices_lock_customer_address();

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
  if cardinality(v_changed) > 0 then
    perform private.write_audit(new.id, 'organization.updated', 'organization', new.id,
      jsonb_build_object('fields', to_jsonb(v_changed)));
  end if;
  return new;
end;
$$;

create or replace function public.get_public_quote(p_public_key text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'organization_name', o.name,
    'business', jsonb_build_object(
      'address', o.business_address,
      'tax_id', o.tax_id,
      'phone', o.contact_phone,
      'email', o.contact_email
    ),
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

create or replace function public.get_public_invoice(p_public_key text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'organization_name', o.name,
    'business', jsonb_build_object(
      'address', o.business_address,
      'tax_id', o.tax_id,
      'phone', o.contact_phone,
      'email', o.contact_email
    ),
    'payment_details', o.payment_details,
    'number', inv.number,
    'title', inv.title,
    'customer_name', inv.customer_name,
    'customer_address', inv.customer_address,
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

revoke execute on function private.invoices_lock_customer_address() from public, anon, authenticated;
