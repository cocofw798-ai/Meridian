-- =============================================================================
-- Business directory in Community
--
-- A business with a published page can choose to be listed in the directory
-- that signed-in Meridian users browse. Off unless the owner switches it on.
-- The directory shows only what the public page already shows.
-- =============================================================================

alter table public.business_pages
  add column in_directory boolean not null default false;

grant insert (in_directory), update (in_directory) on table public.business_pages to authenticated;

create index business_pages_directory_idx on public.business_pages (updated_at desc) where published and in_directory;

create function public.business_directory(p_query text default null, p_limit integer default 24, p_offset integer default 0)
returns table (slug text, name text, headline text, area text, logo text, booking boolean)
language sql
stable
security definer
set search_path = ''
as $$
  with q as (
    select nullif(btrim(left(coalesce(p_query, ''), 80)), '') as term
  )
  select p.slug, o.name, p.headline, p.service_area, o.logo,
         exists (select 1 from public.booking_settings b where b.organization_id = o.id and b.enabled)
  from public.business_pages p
  join public.organizations o on o.id = p.organization_id
  cross join q
  where p.published
    and p.in_directory
    and (q.term is null
         or concat_ws(' ', o.name, p.headline, p.service_area, p.about)
            ilike '%' || replace(replace(replace(q.term, '\', '\\'), '%', '\%'), '_', '\_') || '%')
  order by p.updated_at desc
  limit least(greatest(coalesce(p_limit, 24), 1), 50)
  offset least(greatest(coalesce(p_offset, 0), 0), 1000);
$$;

revoke all on function public.business_directory(text, integer, integer) from public, anon;
grant execute on function public.business_directory(text, integer, integer) to authenticated;
