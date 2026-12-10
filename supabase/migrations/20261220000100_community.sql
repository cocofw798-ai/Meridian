-- =============================================================================
-- Meridian — Community: a profile with education and work, a feed of posts
-- ("at Koster Tiling we do bathrooms"), and private messages between people
-- who use Meridian.
--
-- * Only signed-in people see any of it; nothing is public on the web.
-- * A community profile is opt-in. You need one to post or to message.
-- * Education and work entries are self-reported; the app says so.
-- * Blocking hides two people from each other and stops their messages.
-- * Reporting a post hides it for the reporter; three reports from different
--   people hide it for everyone. Reports stay for the operator to review.
-- * Rate limits in the database keep spam down: 10 posts a day, 20 new
--   conversations a day and 60 messages an hour per person.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Tables
-- -----------------------------------------------------------------------------
create table public.community_profiles (
  user_id          uuid primary key references public.profiles (id) on delete cascade,
  name             text not null check (char_length(btrim(name)) between 1 and 80),
  headline         text not null check (char_length(btrim(headline)) between 1 and 120),
  about            text check (about is null or char_length(about) <= 2000),
  location         text check (location is null or char_length(btrim(location)) between 1 and 80),
  website          text check (website is null or (char_length(website) <= 200 and website ~ '^https://[^[:space:]<>"]+$')),
  open_to_work     boolean not null default false,
  accepts_messages boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create trigger community_profiles_set_updated_at
  before update on public.community_profiles
  for each row execute function private.set_updated_at();

-- Education ("studying / graduated / didn't finish") and work ("current /
-- past"). Years are optional; for studying, end_year is the expected one.
create table public.community_credentials (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.community_profiles (user_id) on delete cascade,
  kind       text not null check (kind in ('education', 'work')),
  place      text not null check (char_length(btrim(place)) between 1 and 120),
  title      text not null check (char_length(btrim(title)) between 1 and 120),
  status     text not null,
  start_year smallint check (start_year between 1940 and 2100),
  end_year   smallint check (end_year between 1940 and 2100),
  created_at timestamptz not null default now(),
  check ((kind = 'education' and status in ('studying', 'graduated', 'did_not_finish'))
      or (kind = 'work' and status in ('current', 'past'))),
  check (start_year is null or end_year is null or end_year >= start_year)
);

create index community_credentials_user_idx on public.community_credentials (user_id);

create table public.community_posts (
  id              uuid primary key default gen_random_uuid(),
  author_id       uuid not null references public.community_profiles (user_id) on delete cascade,
  body            text not null check (char_length(btrim(body)) between 1 and 2000),
  -- Optional: the business the post is about. The name is copied at posting
  -- time, because other people cannot read the organization itself.
  organization_id uuid references public.organizations (id) on delete set null,
  business_name   text check (business_name is null or char_length(business_name) between 1 and 120),
  created_at      timestamptz not null default now()
);

create index community_posts_created_idx on public.community_posts (created_at desc);
create index community_posts_author_idx on public.community_posts (author_id, created_at desc);

create table public.community_blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create index community_blocks_blocked_idx on public.community_blocks (blocked_id);

create table public.community_reports (
  id               uuid primary key default gen_random_uuid(),
  reporter_id      uuid not null references public.profiles (id) on delete cascade,
  post_id          uuid references public.community_posts (id) on delete cascade,
  reported_user_id uuid references public.profiles (id) on delete cascade,
  reason           text not null check (reason in ('spam', 'harassment', 'fake', 'other')),
  details          text check (details is null or char_length(details) <= 500),
  created_at       timestamptz not null default now(),
  check (post_id is not null or reported_user_id is not null),
  unique (reporter_id, post_id)
);

create index community_reports_post_idx on public.community_reports (post_id);

-- One conversation per pair of people, stored with the lower id first.
create table public.community_threads (
  id              uuid primary key default gen_random_uuid(),
  user_low        uuid not null references public.profiles (id) on delete cascade,
  user_high       uuid not null references public.profiles (id) on delete cascade,
  started_by      uuid not null references public.profiles (id) on delete cascade,
  low_read_at     timestamptz,
  high_read_at    timestamptz,
  last_message_at timestamptz not null default now(),
  last_sender_id  uuid,
  created_at      timestamptz not null default now(),
  check (user_low < user_high),
  unique (user_low, user_high)
);

create index community_threads_low_idx on public.community_threads (user_low, last_message_at desc);
create index community_threads_high_idx on public.community_threads (user_high, last_message_at desc);
create index community_threads_started_idx on public.community_threads (started_by, created_at desc);

create table public.community_messages (
  id         uuid primary key default gen_random_uuid(),
  thread_id  uuid not null references public.community_threads (id) on delete cascade,
  sender_id  uuid not null references public.profiles (id) on delete cascade,
  body       text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index community_messages_thread_idx on public.community_messages (thread_id, created_at);
create index community_messages_sender_idx on public.community_messages (sender_id, created_at desc);

-- -----------------------------------------------------------------------------
-- Helpers for policies. SECURITY DEFINER so they can read blocks and reports
-- that the caller cannot see; they only ever answer yes or no.
-- -----------------------------------------------------------------------------
create function private.community_blocked(p_a uuid, p_b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.community_blocks b
    where (b.blocker_id = p_a and b.blocked_id = p_b)
       or (b.blocker_id = p_b and b.blocked_id = p_a)
  );
$$;

create function private.community_post_hidden(p_post_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select count(distinct r.reporter_id) >= 3
  from public.community_reports r
  where r.post_id = p_post_id;
$$;

grant execute on function private.community_blocked(uuid, uuid) to authenticated;
grant execute on function private.community_post_hidden(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- Triggers: tidy input, enforce limits, copy the business name.
-- -----------------------------------------------------------------------------
create function private.community_profiles_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.name := btrim(new.name);
  new.headline := btrim(new.headline);
  new.location := nullif(btrim(new.location), '');
  new.about := nullif(btrim(new.about), '');
  new.website := nullif(btrim(new.website), '');
  return new;
end;
$$;

create trigger community_profiles_before_write
  before insert or update on public.community_profiles
  for each row execute function private.community_profiles_before_write();

create function private.community_credentials_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.place := btrim(new.place);
  new.title := btrim(new.title);
  if (select count(*) from public.community_credentials c where c.user_id = new.user_id) >= 20 then
    raise exception 'you can add up to 20 entries' using errcode = '54000';
  end if;
  return new;
end;
$$;

create trigger community_credentials_before_insert
  before insert on public.community_credentials
  for each row execute function private.community_credentials_before_insert();

create function private.community_posts_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Posting as someone else is refused by row-level security after this.
  if new.author_id = (select auth.uid())
     and not exists (select 1 from public.community_profiles p where p.user_id = new.author_id) then
    raise exception 'create your community profile first' using errcode = '42501';
  end if;
  new.body := btrim(new.body);
  new.created_at := now();
  new.business_name := null;
  if new.organization_id is not null then
    if not private.is_member(new.organization_id) then
      raise exception 'insufficient permissions' using errcode = '42501';
    end if;
    select o.name into new.business_name from public.organizations o where o.id = new.organization_id;
  end if;
  if (select count(*) from public.community_posts p
      where p.author_id = new.author_id and p.created_at > now() - interval '1 day') >= 10 then
    raise exception 'slow down: you can post 10 times a day' using errcode = '54000';
  end if;
  return new;
end;
$$;

create trigger community_posts_before_insert
  before insert on public.community_posts
  for each row execute function private.community_posts_before_insert();

-- -----------------------------------------------------------------------------
-- Privileges: start from nothing, grant back exactly what is needed.
-- -----------------------------------------------------------------------------
revoke all on table public.community_profiles, public.community_credentials, public.community_posts,
  public.community_blocks, public.community_reports, public.community_threads, public.community_messages
  from anon, authenticated;

grant select, delete on table public.community_profiles to authenticated;
grant insert (user_id, name, headline, about, location, website, open_to_work, accepts_messages)
  on table public.community_profiles to authenticated;
grant update (name, headline, about, location, website, open_to_work, accepts_messages)
  on table public.community_profiles to authenticated;

grant select, delete on table public.community_credentials to authenticated;
grant insert (user_id, kind, place, title, status, start_year, end_year)
  on table public.community_credentials to authenticated;

grant select, delete on table public.community_posts to authenticated;
grant insert (author_id, body, organization_id) on table public.community_posts to authenticated;

grant select, delete on table public.community_blocks to authenticated;
grant insert (blocker_id, blocked_id) on table public.community_blocks to authenticated;

grant select on table public.community_reports to authenticated;
grant insert (reporter_id, post_id, reported_user_id, reason, details) on table public.community_reports to authenticated;

-- Conversations are read directly and written only through the functions below.
grant select on table public.community_threads to authenticated;
grant select on table public.community_messages to authenticated;

-- -----------------------------------------------------------------------------
-- Row Level Security
-- -----------------------------------------------------------------------------
alter table public.community_profiles enable row level security;
alter table public.community_credentials enable row level security;
alter table public.community_posts enable row level security;
alter table public.community_blocks enable row level security;
alter table public.community_reports enable row level security;
alter table public.community_threads enable row level security;
alter table public.community_messages enable row level security;

-- Profiles and credentials: every signed-in person can read them, except
-- between people who blocked each other. You manage only your own.
create policy community_profiles_select on public.community_profiles
  for select to authenticated
  using (user_id = (select auth.uid()) or not private.community_blocked((select auth.uid()), user_id));
create policy community_profiles_insert on public.community_profiles
  for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy community_profiles_update on public.community_profiles
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy community_profiles_delete on public.community_profiles
  for delete to authenticated
  using (user_id = (select auth.uid()));

create policy community_credentials_select on public.community_credentials
  for select to authenticated
  using (user_id = (select auth.uid()) or not private.community_blocked((select auth.uid()), user_id));
create policy community_credentials_insert on public.community_credentials
  for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy community_credentials_delete on public.community_credentials
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- Posts: your own always; others' unless blocked, reported by you, or hidden
-- after three reports.
create policy community_posts_select on public.community_posts
  for select to authenticated
  using (
    author_id = (select auth.uid())
    or (
      not private.community_blocked((select auth.uid()), author_id)
      and not exists (select 1 from public.community_reports r
                      where r.post_id = community_posts.id and r.reporter_id = (select auth.uid()))
      and not private.community_post_hidden(id)
    )
  );
create policy community_posts_insert on public.community_posts
  for insert to authenticated
  with check (author_id = (select auth.uid()));
create policy community_posts_delete on public.community_posts
  for delete to authenticated
  using (author_id = (select auth.uid()));

-- Blocks and reports: you see and manage only your own.
create policy community_blocks_select on public.community_blocks
  for select to authenticated
  using (blocker_id = (select auth.uid()));
create policy community_blocks_insert on public.community_blocks
  for insert to authenticated
  with check (blocker_id = (select auth.uid()));
create policy community_blocks_delete on public.community_blocks
  for delete to authenticated
  using (blocker_id = (select auth.uid()));

create policy community_reports_select on public.community_reports
  for select to authenticated
  using (reporter_id = (select auth.uid()));
create policy community_reports_insert on public.community_reports
  for insert to authenticated
  with check (reporter_id = (select auth.uid()));

-- Conversations: only the two people in them.
create policy community_threads_select on public.community_threads
  for select to authenticated
  using ((select auth.uid()) in (user_low, user_high));

create policy community_messages_select on public.community_messages
  for select to authenticated
  using (exists (select 1 from public.community_threads t
                 where t.id = community_messages.thread_id
                   and (select auth.uid()) in (t.user_low, t.user_high)));

-- -----------------------------------------------------------------------------
-- Messaging
-- -----------------------------------------------------------------------------
-- Sends a message to a person, starting the conversation if needed. Returns
-- the conversation id.
create function public.community_send_message(p_to uuid, p_body text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
  v_body text := btrim(coalesce(p_body, ''));
  v_low uuid;
  v_high uuid;
  v_thread uuid;
begin
  if v_me is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if p_to is null or p_to = v_me then
    raise exception 'you cannot message yourself' using errcode = '22023';
  end if;
  if char_length(v_body) not between 1 and 2000 then
    raise exception 'messages are 1 to 2000 characters' using errcode = '22023';
  end if;
  if not exists (select 1 from public.community_profiles p where p.user_id = v_me) then
    raise exception 'create your community profile first' using errcode = '42501';
  end if;
  if not exists (select 1 from public.community_profiles p where p.user_id = p_to) then
    raise exception 'this person has left the community' using errcode = '42501';
  end if;
  if private.community_blocked(v_me, p_to) then
    raise exception 'you can''t message this person' using errcode = '42501';
  end if;

  v_low := least(v_me, p_to);
  v_high := greatest(v_me, p_to);
  select t.id into v_thread from public.community_threads t where t.user_low = v_low and t.user_high = v_high;

  if v_thread is null then
    if not exists (select 1 from public.community_profiles p where p.user_id = p_to and p.accepts_messages) then
      raise exception 'this person isn''t taking new messages' using errcode = '42501';
    end if;
    if (select count(*) from public.community_threads t
        where t.started_by = v_me and t.created_at > now() - interval '1 day') >= 20 then
      raise exception 'slow down: you can start 20 conversations a day' using errcode = '54000';
    end if;
    insert into public.community_threads (user_low, user_high, started_by)
    values (v_low, v_high, v_me)
    on conflict (user_low, user_high) do nothing
    returning id into v_thread;
    if v_thread is null then
      select t.id into v_thread from public.community_threads t where t.user_low = v_low and t.user_high = v_high;
    end if;
  end if;

  if (select count(*) from public.community_messages m
      where m.sender_id = v_me and m.created_at > now() - interval '1 hour') >= 60 then
    raise exception 'slow down: too many messages in the last hour' using errcode = '54000';
  end if;

  insert into public.community_messages (thread_id, sender_id, body) values (v_thread, v_me, v_body);

  update public.community_threads t
  set last_message_at = now(),
      last_sender_id = v_me,
      low_read_at = case when t.user_low = v_me then now() else t.low_read_at end,
      high_read_at = case when t.user_high = v_me then now() else t.high_read_at end
  where t.id = v_thread;

  return v_thread;
end;
$$;

-- Marks a conversation as read by the caller.
create function public.community_mark_read(p_thread_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.community_threads t
  set low_read_at = case when t.user_low = (select auth.uid()) then now() else t.low_read_at end,
      high_read_at = case when t.user_high = (select auth.uid()) then now() else t.high_read_at end
  where t.id = p_thread_id
    and (select auth.uid()) in (t.user_low, t.user_high);
$$;

-- The caller's conversations, newest first, with the other person's name and
-- the last message. SECURITY INVOKER: row-level security decides what shows.
create function public.community_inbox()
returns table (
  thread_id uuid,
  other_id uuid,
  other_name text,
  other_headline text,
  last_message text,
  last_message_at timestamptz,
  last_from_me boolean,
  unread boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  select t.id,
         o.other_id,
         p.name,
         p.headline,
         (select m.body from public.community_messages m
          where m.thread_id = t.id order by m.created_at desc limit 1),
         t.last_message_at,
         coalesce(t.last_sender_id = (select auth.uid()), false),
         coalesce(t.last_sender_id <> (select auth.uid())
           and t.last_message_at > coalesce(case when t.user_low = (select auth.uid()) then t.low_read_at else t.high_read_at end,
                                            '-infinity'::timestamptz), false)
  from public.community_threads t
  cross join lateral (select case when t.user_low = (select auth.uid()) then t.user_high else t.user_low end as other_id) o
  left join public.community_profiles p on p.user_id = o.other_id
  where (select auth.uid()) in (t.user_low, t.user_high)
    and not private.community_blocked((select auth.uid()), o.other_id)
  order by t.last_message_at desc
  limit 100;
$$;

-- How many conversations have a message the caller hasn't read.
create function public.community_unread_count()
returns integer
language sql
stable
security invoker
set search_path = ''
as $$
  select count(*)::integer
  from public.community_threads t
  where (select auth.uid()) in (t.user_low, t.user_high)
    and t.last_sender_id is distinct from (select auth.uid())
    and t.last_sender_id is not null
    and t.last_message_at > coalesce(case when t.user_low = (select auth.uid()) then t.low_read_at else t.high_read_at end,
                                     '-infinity'::timestamptz)
    and not private.community_blocked((select auth.uid()),
          case when t.user_low = (select auth.uid()) then t.user_high else t.user_low end);
$$;

grant execute on function public.community_send_message(uuid, text) to authenticated;
grant execute on function public.community_mark_read(uuid) to authenticated;
grant execute on function public.community_inbox() to authenticated;
grant execute on function public.community_unread_count() to authenticated;
