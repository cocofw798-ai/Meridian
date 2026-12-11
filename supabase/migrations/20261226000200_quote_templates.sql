-- =============================================================================
-- Quote templates
--   A quote saved as a starting point for the next one: title, note,
--   options, deposit and lines (with their option and whether they're an
--   extra). New quotes copy it; the template itself is never sent.
-- =============================================================================

create table public.quote_templates (
  id                  uuid primary key default gen_random_uuid(),
  organization_id     uuid not null references public.organizations (id) on delete cascade,
  name                text not null check (char_length(btrim(name)) between 1 and 100),
  title               text not null check (char_length(btrim(title)) between 1 and 200),
  notes               text check (notes is null or char_length(notes) <= 5000),
  package_names       text[] check (package_names is null or (array_ndims(package_names) = 1 and array_length(package_names, 1) between 2 and 3)),
  recommended_package smallint check (recommended_package between 1 and 3),
  deposit_percent     smallint check (deposit_percent between 1 and 99),
  -- [{description, quantity, unit_price_minor, tax_rate_bp, package, optional}]
  items               jsonb not null default '[]' check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) <= 100),
  created_by          uuid references auth.users (id) on delete set null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index quote_templates_org_idx on public.quote_templates (organization_id, name);

create function private.quote_templates_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if (select count(*) from public.quote_templates t where t.organization_id = new.organization_id) >= 50 then
      raise exception 'you can keep up to 50 templates: delete one first' using errcode = '54000';
    end if;
    new.created_by := auth.uid();
    new.created_at := now();
  end if;
  new.name := btrim(new.name);
  new.title := btrim(new.title);
  new.updated_at := now();
  return new;
end;
$$;

create trigger quote_templates_before_write
  before insert or update on public.quote_templates
  for each row execute function private.quote_templates_before_write();

create trigger quote_templates_pin_org
  before update on public.quote_templates
  for each row execute function private.prevent_organization_change();

alter table public.quote_templates enable row level security;

create policy quote_templates_select_member on public.quote_templates
  for select to authenticated
  using ((select private.is_member(organization_id)));

create policy quote_templates_insert_writer on public.quote_templates
  for insert to authenticated
  with check ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])));

create policy quote_templates_update_writer on public.quote_templates
  for update to authenticated
  using ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])))
  with check ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])));

create policy quote_templates_delete_writer on public.quote_templates
  for delete to authenticated
  using ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])));

revoke all on table public.quote_templates from anon, authenticated;
grant select, delete on table public.quote_templates to authenticated;
grant insert (organization_id, name, title, notes, package_names, recommended_package, deposit_percent, items)
  on table public.quote_templates to authenticated;
grant update (name, title, notes, package_names, recommended_package, deposit_percent, items)
  on table public.quote_templates to authenticated;

revoke execute on function private.quote_templates_before_write() from public, anon, authenticated;
