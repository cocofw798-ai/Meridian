-- =============================================================================
-- Quote options and optional extras
--   * Packages ("Good / Better / Best"): a quote can offer two or three
--     named packages. Each line belongs to every package (package null) or
--     to one of them. The customer picks one when accepting; until then the
--     business's recommended package (or the first) counts.
--   * Optional extras: lines the customer may tick when accepting. They
--     don't count until ticked.
--   * The quote's totals always follow what counts: the chosen (or
--     recommended) package plus the ticked extras. The invoice made from an
--     accepted quote gets exactly those lines.
-- =============================================================================

alter table public.quotes
  -- Two or three names, checked by quotes_options_before_update.
  add column package_names       text[],
  add column recommended_package smallint check (recommended_package between 1 and 3),
  -- Set only by the customer's answer (answer_quote).
  add column chosen_package      smallint check (chosen_package between 1 and 3),
  add column chosen_extras       uuid[] not null default '{}' check (cardinality(chosen_extras) <= 100);

alter table public.quote_items
  add column package  smallint check (package between 1 and 3),
  add column optional boolean not null default false;

grant update (package_names, recommended_package) on table public.quotes to authenticated;
grant insert (package, optional), update (package, optional) on table public.quote_items to authenticated;

-- -----------------------------------------------------------------------------
-- What counts towards the total
-- -----------------------------------------------------------------------------
create function private.quote_totals(p_quote uuid, p_names text[], p_package smallint, p_extras uuid[],
                                     out subtotal bigint, out tax bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(i.subtotal_minor), 0)::bigint, coalesce(sum(i.tax_minor), 0)::bigint
  from public.quote_items i
  where i.quote_id = p_quote
    and (p_names is null or i.package is null or i.package = p_package)
    and (not i.optional or i.id = any(p_extras));
$$;

create or replace function private.quote_items_recalc()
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
  from public.quotes src
  cross join lateral private.quote_totals(
    src.id, src.package_names, coalesce(src.chosen_package, src.recommended_package, 1)::smallint, src.chosen_extras) t
  where q.id = v_quote and src.id = v_quote;
  return null;
end;
$$;

-- Packages and the recommendation are part of the offer: locked once sent.
-- Choices belong to an acceptance and are cleared when the quote leaves it.
-- Totals follow whenever any of it changes.
create function private.quotes_options_before_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_totals record;
begin
  if old.status <> 'draft' and (
       new.package_names is distinct from old.package_names
       or new.recommended_package is distinct from old.recommended_package
     ) then
    raise exception 'quote is locked: move it back to draft to edit it' using errcode = '55000';
  end if;

  if new.package_names is not null and (
       array_ndims(new.package_names) <> 1
       or array_length(new.package_names, 1) not between 2 and 3
       or exists (select 1 from unnest(new.package_names) n where n is null or char_length(btrim(n)) not between 1 and 60)
     ) then
    raise exception 'give two or three options a name of up to 60 characters' using errcode = '23514';
  end if;

  if new.status is distinct from old.status and new.status <> 'accepted' then
    new.chosen_package := null;
    new.chosen_extras := '{}';
  end if;

  new.package_names := (select array_agg(btrim(n) order by o) from unnest(new.package_names) with ordinality u(n, o));
  if new.package_names is null then
    new.recommended_package := null;
  elsif new.recommended_package > array_length(new.package_names, 1) then
    new.recommended_package := null;
  end if;

  if new.package_names is distinct from old.package_names
     or new.recommended_package is distinct from old.recommended_package
     or new.chosen_package is distinct from old.chosen_package
     or new.chosen_extras is distinct from old.chosen_extras then
    select * into v_totals from private.quote_totals(
      new.id, new.package_names, coalesce(new.chosen_package, new.recommended_package, 1)::smallint, new.chosen_extras);
    new.subtotal_minor := v_totals.subtotal;
    new.tax_minor := v_totals.tax;
    new.total_minor := v_totals.subtotal + v_totals.tax;
  end if;
  return new;
end;
$$;

create trigger quotes_options_before_update
  before update on public.quotes
  for each row execute function private.quotes_options_before_update();

-- -----------------------------------------------------------------------------
-- The customer's answer, now with their choices
-- -----------------------------------------------------------------------------
drop function public.answer_quote(text, boolean, text, text);

create function public.answer_quote(p_public_key text, p_accept boolean, p_name text default null, p_reason text default null,
                                    p_package smallint default null, p_extras uuid[] default null)
returns public.quote_status
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_quote public.quotes%rowtype;
  v_tz text;
  v_name text := nullif(btrim(coalesce(p_name, '')), '');
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_package smallint;
  v_extras uuid[];
begin
  if p_public_key is null or p_public_key !~ '^[0-9a-f]{32}$' or p_accept is null then
    raise exception 'quote not found' using errcode = 'P0002';
  end if;
  if p_accept and (v_name is null or char_length(v_name) > 120) then
    raise exception 'type your full name to accept' using errcode = '22023';
  end if;
  if not p_accept and v_reason is not null and char_length(v_reason) > 1000 then
    raise exception 'the reason is too long' using errcode = '22001';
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

  if not p_accept then
    update public.quotes
    set status = 'declined', accepted_name = null, decline_reason = v_reason
    where id = v_quote.id;
    return 'declined';
  end if;

  if v_quote.package_names is not null then
    v_package := coalesce(p_package, v_quote.recommended_package, 1);
    if v_package < 1 or v_package > array_length(v_quote.package_names, 1) then
      raise exception 'choose one of the options' using errcode = '22023';
    end if;
  end if;

  -- Only real extras of this quote, in the chosen package or in all of them.
  select coalesce(array_agg(i.id), '{}') into v_extras
  from public.quote_items i
  where i.quote_id = v_quote.id
    and i.optional
    and i.id = any(coalesce(p_extras, '{}'))
    and (v_quote.package_names is null or i.package is null or i.package = v_package);

  update public.quotes
  set status = 'accepted',
      accepted_name = v_name,
      decline_reason = null,
      chosen_package = v_package,
      chosen_extras = v_extras
  where id = v_quote.id;
  return 'accepted';
end;
$$;

-- -----------------------------------------------------------------------------
-- The customer's page shows the options, extras and what was chosen
-- -----------------------------------------------------------------------------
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
    'accepted_name', q.accepted_name,
    'decline_reason', q.decline_reason,
    'package_names', q.package_names,
    'recommended_package', q.recommended_package,
    'chosen_package', q.chosen_package,
    'chosen_extras', to_jsonb(q.chosen_extras),
    'expired', q.status = 'sent' and q.valid_until is not null
               and q.valid_until < (now() at time zone o.timezone)::date,
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', i.id,
               'description', i.description,
               'quantity', i.quantity,
               'unit_price_minor', i.unit_price_minor,
               'tax_rate_bp', i.tax_rate_bp,
               'subtotal_minor', i.subtotal_minor,
               'tax_minor', i.tax_minor,
               'package', i.package,
               'optional', i.optional
             ) order by i.position, i.created_at)
      from public.quote_items i
      where i.quote_id = q.id
    ), '[]'::jsonb),
    'messages', coalesce((
      select jsonb_agg(jsonb_build_object(
               'author', m.author,
               'body', m.body,
               'created_at', m.created_at
             ) order by m.created_at)
      from public.quote_messages m
      where m.quote_id = q.id
    ), '[]'::jsonb)
  )
  from public.quotes q
  join public.organizations o on o.id = q.organization_id
  where p_public_key ~ '^[0-9a-f]{32}$'
    and q.public_key = p_public_key
    and q.status <> 'draft';
$$;

-- -----------------------------------------------------------------------------
-- The invoice gets what was accepted: the chosen package and ticked extras
-- -----------------------------------------------------------------------------
create or replace function public.create_invoice_from_quote(p_quote_id uuid)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_quote public.quotes%rowtype;
  v_invoice uuid;
  v_package smallint;
begin
  select * into v_quote from public.quotes where id = p_quote_id;
  if not found then
    raise exception 'quote not found' using errcode = 'P0002';
  end if;
  if not private.has_role(v_quote.organization_id, array['owner', 'admin', 'member']::public.org_role[]) then
    raise exception 'insufficient permissions' using errcode = '42501';
  end if;
  v_package := coalesce(v_quote.chosen_package, v_quote.recommended_package, 1);

  insert into public.invoices (organization_id, quote_id, contact_id, title, customer_name, customer_email, deposit_percent)
  values (v_quote.organization_id, v_quote.id, v_quote.contact_id, v_quote.title, v_quote.customer_name, v_quote.customer_email,
          v_quote.deposit_percent)
  returning id into v_invoice;

  insert into public.invoice_items (organization_id, invoice_id, position, description, quantity, unit_price_minor, tax_rate_bp)
  select v_quote.organization_id, v_invoice, i.position, i.description, i.quantity, i.unit_price_minor, i.tax_rate_bp
  from public.quote_items i
  where i.quote_id = v_quote.id
    and (v_quote.package_names is null or i.package is null or i.package = v_package)
    and (not i.optional or i.id = any(v_quote.chosen_extras))
  order by i.position, i.created_at;

  return v_invoice;
end;
$$;

-- -----------------------------------------------------------------------------
-- Function privileges
-- -----------------------------------------------------------------------------
revoke execute on function
  private.quote_totals(uuid, text[], smallint, uuid[]),
  private.quotes_options_before_update(),
  public.answer_quote(text, boolean, text, text, smallint, uuid[])
from public, anon, authenticated;

grant execute on function public.answer_quote(text, boolean, text, text, smallint, uuid[]) to anon, authenticated;
