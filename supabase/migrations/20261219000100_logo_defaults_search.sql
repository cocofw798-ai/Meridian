-- =============================================================================
-- Meridian — business logo, standard texts for new quotes and invoices, and
-- one search across customers, inquiries, quotes and invoices.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Logo and standard texts (owners edit them, like the other business details)
-- -----------------------------------------------------------------------------
-- The logo is a small image the browser has already resized and re-encoded,
-- stored inline as a data URL. Only raster formats: never SVG, which can
-- carry scripts. About 110 KB of image at most.
alter table public.organizations
  add column logo text check (
    logo is null
    or (char_length(logo) <= 150000
        and logo ~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$')
  ),
  add column quote_default_notes text check (quote_default_notes is null or char_length(quote_default_notes) <= 2000),
  add column invoice_default_notes text check (invoice_default_notes is null or char_length(invoice_default_notes) <= 2000),
  add column quote_valid_days integer check (quote_valid_days is null or quote_valid_days between 1 and 365);

grant update (logo, quote_default_notes, invoice_default_notes, quote_valid_days)
  on table public.organizations to authenticated;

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
  if cardinality(v_changed) > 0 then
    perform private.write_audit(new.id, 'organization.updated', 'organization', new.id,
      jsonb_build_object('fields', to_jsonb(v_changed)));
  end if;
  return new;
end;
$$;

-- Public: the logo behind a link customers open (a sent quote, a sent
-- invoice or an enabled inquiry form). Nothing for drafts or unknown keys.
create function public.get_public_logo(p_public_key text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select o.logo
  from public.organizations o
  where p_public_key ~ '^[0-9a-f]{32}$'
    and o.id = coalesce(
      (select q.organization_id from public.quotes q where q.public_key = p_public_key and q.status <> 'draft'),
      (select i.organization_id from public.invoices i where i.public_key = p_public_key and i.status <> 'draft'),
      (select f.organization_id from public.inquiry_forms f where f.public_key = p_public_key and f.enabled)
    );
$$;

-- -----------------------------------------------------------------------------
-- Search. SECURITY INVOKER: row-level security decides what the caller can
-- see, and the organization filter keeps results to the one being viewed.
-- Matches names, companies, emails, phone numbers, titles and numbers
-- ("41", "Q-0041", "INV-12"). Phone numbers match however they are written.
-- -----------------------------------------------------------------------------
create function public.search_organization(p_organization_id uuid, p_query text)
returns table (
  kind text,
  id uuid,
  title text,
  subtitle text,
  number integer,
  status text,
  total_minor bigint,
  currency_code text,
  updated_at timestamptz
)
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_q text := btrim(coalesce(p_query, ''));
  v_like text;
  v_number integer;
  v_digits text;
begin
  if char_length(v_q) < 2 or char_length(v_q) > 100 then
    return;
  end if;
  v_like := '%' || replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  v_number := nullif(substring(v_q from '^(?:[A-Za-z]{1,3}-?)?0*([0-9]{1,9})$'), '')::integer;
  -- Phone digits without leading zeros, so "06 1234…" finds "+31 6 1234…".
  v_digits := ltrim(regexp_replace(v_q, '[^0-9]', '', 'g'), '0');

  return query
  (select 'customer'::text, c.id, c.name, concat_ws(' · ', c.email, c.phone), null::integer, null::text,
          null::bigint, null::text, c.updated_at
     from public.contacts c
    where c.organization_id = p_organization_id
      and (c.name ilike v_like or c.email ilike v_like
           or (char_length(v_digits) >= 4 and regexp_replace(coalesce(c.phone, ''), '[^0-9]', '', 'g') like '%' || v_digits || '%'))
    order by c.updated_at desc
    limit 8)
  union all
  (select 'lead'::text, l.id, l.name, concat_ws(' · ', l.company, l.email, l.phone), null::integer, l.status::text,
          null::bigint, null::text, l.updated_at
     from public.leads l
    where l.organization_id = p_organization_id
      and (l.name ilike v_like or l.email ilike v_like or l.company ilike v_like
           or (char_length(v_digits) >= 4 and regexp_replace(coalesce(l.phone, ''), '[^0-9]', '', 'g') like '%' || v_digits || '%'))
    order by l.updated_at desc
    limit 8)
  union all
  (select 'quote'::text, q.id, q.title, q.customer_name, q.number, q.status::text,
          q.total_minor, q.currency_code, q.updated_at
     from public.quotes q
    where q.organization_id = p_organization_id
      and (q.title ilike v_like or q.customer_name ilike v_like or q.customer_email ilike v_like
           or (v_number is not null and q.number = v_number and v_q !~* '^inv'))
    order by q.updated_at desc
    limit 8)
  union all
  (select 'invoice'::text, i.id, i.title, i.customer_name, i.number, i.status::text,
          i.total_minor, i.currency_code, i.updated_at
     from public.invoices i
    where i.organization_id = p_organization_id
      and (i.title ilike v_like or i.customer_name ilike v_like or i.customer_email ilike v_like
           or (v_number is not null and i.number = v_number and v_q !~* '^q'))
    order by i.updated_at desc
    limit 8);
end;
$$;

-- -----------------------------------------------------------------------------
-- Function privileges
-- -----------------------------------------------------------------------------
revoke execute on function
  public.get_public_logo(text),
  public.search_organization(uuid, text)
from public, anon, authenticated;

grant execute on function public.get_public_logo(text) to anon, authenticated;
grant execute on function public.search_organization(uuid, text) to authenticated;
