-- =============================================================================
-- Meridian — online booking on the business page.
--
--   booking_settings   per business: on or off, how long a visit takes, which
--                      weekdays and hours, how much notice, how far ahead.
--                      Owners change it; members read it.
--   bookings           a visitor's booked time. Each booking also lands as a
--                      lead (source 'booking'), so it follows the usual path to
--                      a quote. Members confirm or cancel; nobody moves it.
--   get_booking_slots  the free times a visitor can pick, for a published page.
--   book_slot          books one of those times. Checks the time is really
--                      offered and still free, under a lock, with a rate limit.
-- Times are in the business's own time zone.
-- =============================================================================

create table public.booking_settings (
  organization_id uuid primary key references public.organizations (id) on delete cascade,
  enabled         boolean not null default false,
  slot_minutes    smallint not null default 60 check (slot_minutes between 15 and 480 and slot_minutes % 15 = 0),
  weekdays        smallint[] not null default '{1,2,3,4,5}'
                  check (cardinality(weekdays) between 1 and 7 and weekdays <@ '{1,2,3,4,5,6,7}'::smallint[]),
  day_start       time not null default '09:00',
  day_end         time not null default '17:00',
  notice_hours    smallint not null default 24 check (notice_hours between 0 and 336),
  days_ahead      smallint not null default 30 check (days_ahead between 1 and 60),
  note            text check (note is null or char_length(note) <= 300),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint booking_settings_hours check (
    day_end > day_start
    and date_part('second', day_start) = 0 and date_part('second', day_end) = 0
    and date_part('minute', day_start)::int % 15 = 0 and date_part('minute', day_end)::int % 15 = 0
  )
);

create trigger booking_settings_set_updated_at
  before update on public.booking_settings
  for each row execute function private.set_updated_at();

create trigger booking_settings_pin_org
  before update on public.booking_settings
  for each row execute function private.prevent_organization_change();

create function private.booking_settings_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.note := nullif(btrim(new.note), '');
  new.weekdays := array(select distinct d from unnest(new.weekdays) d order by d);
  if new.day_start + make_interval(mins => new.slot_minutes) > new.day_end then
    raise exception 'a visit must fit between the start and end of the day' using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger booking_settings_before_write
  before insert or update on public.booking_settings
  for each row execute function private.booking_settings_before_write();

create type public.booking_status as enum ('requested', 'confirmed', 'cancelled');

create table public.bookings (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  lead_id         uuid,
  starts_at       timestamptz not null,
  ends_at         timestamptz not null,
  name            text not null check (char_length(btrim(name)) between 1 and 200),
  email           text check (email is null
                              or (char_length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  phone           text check (phone is null or (char_length(phone) <= 40 and phone ~ '^[0-9+()./ -]+$')),
  message         text check (message is null or char_length(message) <= 2000),
  status          public.booking_status not null default 'requested',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint bookings_time check (ends_at > starts_at),
  constraint bookings_contact check (email is not null or phone is not null),
  constraint bookings_lead_same_org
    foreign key (lead_id, organization_id)
    references public.leads (id, organization_id)
    on delete set null (lead_id)
);

create index bookings_org_starts_idx on public.bookings (organization_id, starts_at);
-- Two live bookings never start at the same moment.
create unique index bookings_live_start_unique on public.bookings (organization_id, starts_at) where status <> 'cancelled';

create trigger bookings_set_updated_at
  before update on public.bookings
  for each row execute function private.set_updated_at();

create trigger bookings_pin_org
  before update on public.bookings
  for each row execute function private.prevent_organization_change();

-- A cancelled booking stays cancelled: the time may already be booked again.
create function private.bookings_before_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status = 'cancelled' and new.status <> 'cancelled' then
    raise exception 'a cancelled booking cannot be brought back' using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger bookings_before_update
  before update on public.bookings
  for each row execute function private.bookings_before_update();

-- -----------------------------------------------------------------------------
-- Privileges and row-level security
-- -----------------------------------------------------------------------------
revoke all on table public.booking_settings, public.bookings from anon, authenticated;

grant select on table public.booking_settings to authenticated;
grant insert (organization_id, enabled, slot_minutes, weekdays, day_start, day_end, notice_hours, days_ahead, note)
  on table public.booking_settings to authenticated;
grant update (enabled, slot_minutes, weekdays, day_start, day_end, notice_hours, days_ahead, note)
  on table public.booking_settings to authenticated;

-- Bookings arrive only through book_slot(); the team confirms, cancels or deletes.
grant select, delete on table public.bookings to authenticated;
grant update (status) on table public.bookings to authenticated;

alter table public.booking_settings enable row level security;
alter table public.bookings enable row level security;

create policy booking_settings_select_member on public.booking_settings
  for select to authenticated
  using ((select private.is_member(organization_id)));

create policy booking_settings_insert_owner on public.booking_settings
  for insert to authenticated
  with check ((select private.has_role(organization_id, array['owner']::public.org_role[])));

create policy booking_settings_update_owner on public.booking_settings
  for update to authenticated
  using ((select private.has_role(organization_id, array['owner']::public.org_role[])))
  with check ((select private.has_role(organization_id, array['owner']::public.org_role[])));

create policy bookings_select_member on public.bookings
  for select to authenticated
  using ((select private.is_member(organization_id)));

create policy bookings_update_writer on public.bookings
  for update to authenticated
  using ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])))
  with check ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])));

create policy bookings_delete_writer on public.bookings
  for delete to authenticated
  using ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])));

-- -----------------------------------------------------------------------------
-- Free times. The business's published page and booking must both be on.
-- -----------------------------------------------------------------------------
create function private.booking_org(p_slug text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.organization_id
  from public.business_pages p
  join public.booking_settings s on s.organization_id = p.organization_id
  where p_slug is not null
    and char_length(p_slug) <= 40
    and p.slug = lower(p_slug)
    and p.published
    and s.enabled;
$$;

create function private.free_slots(p_org uuid)
returns setof timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  with s as (
    select bs.*, o.timezone as tz, make_interval(mins => bs.slot_minutes) as len
    from public.booking_settings bs
    join public.organizations o on o.id = bs.organization_id
    where bs.organization_id = p_org
  ),
  days as (
    select s.*, ((now() at time zone s.tz)::date + i) as d
    from s, generate_series(0, s.days_ahead) as i
  ),
  candidates as (
    select (t at time zone days.tz) as starts_at, days.len
    from days,
         generate_series(days.d + days.day_start, days.d + days.day_end - days.len, days.len) as t
    where extract(isodow from days.d)::smallint = any (days.weekdays)
  )
  select c.starts_at
  from candidates c, s
  where c.starts_at >= now() + make_interval(hours => s.notice_hours)
    and not exists (
      select 1 from public.bookings b
      where b.organization_id = p_org
        and b.status <> 'cancelled'
        and b.starts_at < c.starts_at + c.len
        and b.ends_at > c.starts_at
    )
  order by c.starts_at
  limit 800;
$$;

-- What the booking part of the page needs: visit length, the note, the time
-- zone and the free times. Null when booking is off or the page is unpublished.
create function public.get_booking_slots(p_slug text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_org uuid := private.booking_org(p_slug);
begin
  if v_org is null then
    return null;
  end if;
  return (
    select jsonb_build_object(
      'slot_minutes', s.slot_minutes,
      'note', s.note,
      'timezone', o.timezone,
      'slots', coalesce((select jsonb_agg(f) from private.free_slots(v_org) f), '[]'::jsonb)
    )
    from public.booking_settings s
    join public.organizations o on o.id = s.organization_id
    where s.organization_id = v_org
  );
end;
$$;

-- Book a time. The visitor also lands as a lead.
create function public.book_slot(
  p_slug text,
  p_starts_at timestamptz,
  p_name text,
  p_email text,
  p_phone text,
  p_message text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org     uuid := private.booking_org(p_slug);
  v_len     interval;
  v_recent  int;
  v_lead    uuid;
  v_email   text := nullif(lower(btrim(p_email)), '');
  v_phone   text := nullif(btrim(p_phone), '');
begin
  if v_org is null then
    raise exception 'booking not available' using errcode = 'P0002';
  end if;

  -- One booking at a time per business, so two visitors cannot take one slot.
  select make_interval(mins => slot_minutes) into v_len
  from public.booking_settings
  where organization_id = v_org
  for update;

  if v_email is null and v_phone is null then
    raise exception 'an email address or phone number is required' using errcode = '22023';
  end if;

  if p_starts_at is null or not exists (select 1 from private.free_slots(v_org) f where f = p_starts_at) then
    raise exception 'that time is no longer free, please pick another' using errcode = '22023';
  end if;

  -- Basic spam protection: at most 20 bookings per business per hour.
  select count(*) into v_recent
  from public.bookings
  where organization_id = v_org
    and created_at > now() - interval '1 hour';
  if v_recent >= 20 then
    raise exception 'too many submissions, please try again later' using errcode = '54000';
  end if;

  insert into public.leads (organization_id, name, email, phone, message, source)
  values (v_org, p_name, v_email, v_phone, nullif(btrim(p_message), ''), 'booking')
  returning id into v_lead;

  insert into public.bookings (organization_id, lead_id, starts_at, ends_at, name, email, phone, message)
  values (v_org, v_lead, p_starts_at, p_starts_at + v_len, btrim(p_name), v_email, v_phone, nullif(btrim(p_message), ''));
end;
$$;

grant execute on function public.get_booking_slots(text) to anon, authenticated;
grant execute on function public.book_slot(text, timestamptz, text, text, text, text) to anon, authenticated;

-- The business page says whether booking is on.
create or replace function public.get_business_page(p_slug text)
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
    'booking', p.published and exists (select 1 from public.booking_settings s where s.organization_id = o.id and s.enabled),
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
