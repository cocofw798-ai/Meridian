-- =============================================================================
-- Meridian — "Opened" tracking for quotes and invoices, and a price list
--
-- 1. When the customer opens a quote or invoice link, we record when it was
--    first and last opened and how often. Recorded from the browser (so link
--    preview bots don't count) and never for members of the organization
--    (so the business previewing its own link doesn't count).
-- 2. catalog_items: an organization's reusable price list, used to add a
--    line to a quote or invoice with one tap.
-- =============================================================================

alter table public.quotes
  add column first_viewed_at timestamptz,
  add column last_viewed_at timestamptz,
  add column view_count integer not null default 0;

alter table public.invoices
  add column first_viewed_at timestamptz,
  add column last_viewed_at timestamptz,
  add column view_count integer not null default 0;

-- Public: record that a customer opened a sent document. Returns nothing.
create function public.record_document_view(p_kind text, p_public_key text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid;
begin
  if p_public_key is null or p_public_key !~ '^[0-9a-f]{32}$' then
    return;
  end if;

  if p_kind = 'quote' then
    select organization_id into v_org from public.quotes where public_key = p_public_key and status <> 'draft';
  elsif p_kind = 'invoice' then
    select organization_id into v_org from public.invoices where public_key = p_public_key and status <> 'draft';
  else
    return;
  end if;

  -- Unknown link, or someone from the business itself looking at it.
  if v_org is null or (auth.uid() is not null and private.is_member(v_org)) then
    return;
  end if;

  if p_kind = 'quote' then
    update public.quotes
    set first_viewed_at = coalesce(first_viewed_at, now()),
        last_viewed_at = now(),
        view_count = least(view_count + 1, 1000000)
    where public_key = p_public_key;
  else
    update public.invoices
    set first_viewed_at = coalesce(first_viewed_at, now()),
        last_viewed_at = now(),
        view_count = least(view_count + 1, 1000000)
    where public_key = p_public_key;
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- Price list
-- -----------------------------------------------------------------------------
create table public.catalog_items (
  id               uuid primary key default gen_random_uuid(),
  organization_id  uuid not null references public.organizations (id) on delete cascade,
  name             text not null check (char_length(btrim(name)) between 1 and 200),
  unit_price_minor bigint not null check (unit_price_minor between 0 and 10000000000),
  tax_rate_bp      integer not null default 0 check (tax_rate_bp between 0 and 10000),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index catalog_items_org_name_idx on public.catalog_items (organization_id, name);

create trigger catalog_items_set_updated_at
  before update on public.catalog_items
  for each row execute function private.set_updated_at();

create trigger catalog_items_pin_org
  before update on public.catalog_items
  for each row execute function private.prevent_organization_change();

create function private.catalog_items_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.catalog_items where organization_id = new.organization_id) >= 200 then
    raise exception 'a price list can have at most 200 items' using errcode = '54000';
  end if;
  new.name := btrim(new.name);
  return new;
end;
$$;

create trigger catalog_items_limit
  before insert on public.catalog_items
  for each row execute function private.catalog_items_limit();

revoke all on table public.catalog_items from anon, authenticated;
grant select, delete on table public.catalog_items to authenticated;
grant insert (organization_id, name, unit_price_minor, tax_rate_bp) on table public.catalog_items to authenticated;
grant update (name, unit_price_minor, tax_rate_bp) on table public.catalog_items to authenticated;

alter table public.catalog_items enable row level security;

create policy catalog_items_select_member on public.catalog_items
  for select to authenticated
  using ((select private.is_member(organization_id)));

create policy catalog_items_insert_writer on public.catalog_items
  for insert to authenticated
  with check ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])));

create policy catalog_items_update_writer on public.catalog_items
  for update to authenticated
  using ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])))
  with check ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])));

create policy catalog_items_delete_writer on public.catalog_items
  for delete to authenticated
  using ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])));

revoke execute on function
  public.record_document_view(text, text),
  private.catalog_items_limit()
from public, anon, authenticated;

grant execute on function public.record_document_view(text, text) to anon, authenticated;
