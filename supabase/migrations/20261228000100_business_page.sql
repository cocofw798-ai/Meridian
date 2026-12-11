-- =============================================================================
-- Meridian — a free public page per business, and a review link.
--
--   organizations.review_link   the business's review page (Google or other),
--                               shown to the customer on a paid invoice and on
--                               the business page.
--   business_pages              one page per business at /b/<slug>: a headline,
--                               a short story, the area served, the price list
--                               and contact details if the owner wants them.
--                               Only owners change it; members can read it.
--   get_business_page(slug)     what a visitor sees, for a published page.
--                               Members of the business also see it unpublished,
--                               as a preview.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Review link
-- -----------------------------------------------------------------------------
alter table public.organizations
  add column review_link text check (review_link is null
                                     or (char_length(review_link) <= 500 and review_link ~ '^https://[^\s<>"]+$'));

grant update (review_link) on table public.organizations to authenticated;

-- The review link joins the branding a customer link returns: only on an
-- invoice that has been paid, and on every plan.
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
  v_status  text;
  v_paid    boolean;
  o         public.organizations;
begin
  if p_public_key is null or p_public_key !~ '^[0-9a-f]{32}$' then
    return null;
  end if;
  select q.organization_id into v_org from public.quotes q where q.public_key = p_public_key and q.status <> 'draft';
  if v_org is null then
    select i.organization_id, i.status::text into v_org, v_status from public.invoices i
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
    'payment_link', case when v_paid and v_invoice then o.payment_link end,
    'review_link', case when v_status = 'paid' then o.review_link end
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- business_pages
-- -----------------------------------------------------------------------------
create table public.business_pages (
  organization_id uuid primary key references public.organizations (id) on delete cascade,
  -- 3 to 40 lowercase letters, digits and single hyphens, not at either end.
  slug            text not null unique
                  check (slug ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$' and slug !~ '--'),
  published       boolean not null default false,
  headline        text check (headline is null or char_length(headline) <= 120),
  about           text check (about is null or char_length(about) <= 2000),
  service_area    text check (service_area is null or char_length(service_area) <= 120),
  show_prices     boolean not null default true,
  show_contact    boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create trigger business_pages_set_updated_at
  before update on public.business_pages
  for each row execute function private.set_updated_at();

create trigger business_pages_pin_org
  before update on public.business_pages
  for each row execute function private.prevent_organization_change();

-- Tidy the texts: trimmed, and empty means none.
create function private.business_pages_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.slug := lower(btrim(new.slug));
  new.headline := nullif(btrim(new.headline), '');
  new.about := nullif(btrim(new.about), '');
  new.service_area := nullif(btrim(new.service_area), '');
  return new;
end;
$$;

create trigger business_pages_before_write
  before insert or update on public.business_pages
  for each row execute function private.business_pages_before_write();

revoke all on table public.business_pages from anon, authenticated;
grant select, delete on table public.business_pages to authenticated;
grant insert (organization_id, slug, published, headline, about, service_area, show_prices, show_contact)
  on table public.business_pages to authenticated;
grant update (slug, published, headline, about, service_area, show_prices, show_contact)
  on table public.business_pages to authenticated;

alter table public.business_pages enable row level security;

create policy business_pages_select_member on public.business_pages
  for select to authenticated
  using ((select private.is_member(organization_id)));

create policy business_pages_insert_owner on public.business_pages
  for insert to authenticated
  with check ((select private.has_role(organization_id, array['owner']::public.org_role[])));

create policy business_pages_update_owner on public.business_pages
  for update to authenticated
  using ((select private.has_role(organization_id, array['owner']::public.org_role[])))
  with check ((select private.has_role(organization_id, array['owner']::public.org_role[])));

create policy business_pages_delete_owner on public.business_pages
  for delete to authenticated
  using ((select private.has_role(organization_id, array['owner']::public.org_role[])));

-- -----------------------------------------------------------------------------
-- What a visitor sees. Null for an unknown or unpublished page (members of the
-- business see their own unpublished page, to preview it).
-- -----------------------------------------------------------------------------
create function public.get_business_page(p_slug text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  p public.business_pages;
  o public.organizations;
begin
  if p_slug is null or char_length(p_slug) > 40 then
    return null;
  end if;
  select * into p from public.business_pages where slug = lower(p_slug);
  if p.organization_id is null or not (p.published or private.is_member(p.organization_id)) then
    return null;
  end if;
  select * into o from public.organizations where id = p.organization_id;
  return jsonb_build_object(
    'slug', p.slug,
    'published', p.published,
    'name', o.name,
    'headline', p.headline,
    'about', p.about,
    'area', p.service_area,
    'logo', o.logo,
    'brand_color', case when private.organization_plan(o.id) <> 'free' then o.brand_color end,
    'currency_code', o.currency_code,
    'phone', case when p.show_contact then o.contact_phone end,
    'email', case when p.show_contact then o.contact_email end,
    'address', case when p.show_contact then o.business_address end,
    'review_link', o.review_link,
    'inquiry_key', (select f.public_key from public.inquiry_forms f where f.organization_id = o.id and f.enabled),
    'sent_with', private.subscribed_plan(o.id) is null,
    'services', case when p.show_prices then coalesce((
      select jsonb_agg(jsonb_build_object('name', c.name, 'unit_price_minor', c.unit_price_minor, 'tax_rate_bp', c.tax_rate_bp)
                       order by c.name)
      from (select ci.name, ci.unit_price_minor, ci.tax_rate_bp
              from public.catalog_items ci
             where ci.organization_id = o.id
             order by ci.name
             limit 60) c
    ), '[]'::jsonb) else '[]'::jsonb end
  );
end;
$$;

grant execute on function public.get_business_page(text) to anon, authenticated;
