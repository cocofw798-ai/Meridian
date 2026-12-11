-- =============================================================================
-- Founder tools: dashboard, feedback inbox and community reports review
--
-- The operator is whoever signs in with an address listed in
-- private.operators, once that address is confirmed. Every founder function
-- checks that first and raises otherwise, so nobody else can call them, even
-- straight through the API. Founders see counts, the feedback people send
-- and reported community posts; never anyone's quotes, invoices or customers.
-- =============================================================================

create table private.operators (
  email text primary key check (email = lower(email))
);

alter table private.operators enable row level security;
revoke all on table private.operators from public, anon, authenticated;

insert into private.operators (email) values ('avenordigitalstudios@gmail.com');

create function private.is_operator()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.users u
    join private.operators o on o.email = lower(u.email)
    where u.id = (select auth.uid())
      and u.email_confirmed_at is not null
  );
$$;

revoke all on function private.is_operator() from public;
grant execute on function private.is_operator() to authenticated;

-- For the app: show the founder link or not.
create function public.is_operator()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_operator();
$$;

revoke all on function public.is_operator() from public, anon;
grant execute on function public.is_operator() to authenticated;

create function private.require_operator()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_operator() then
    raise exception 'founders only' using errcode = '42501';
  end if;
end;
$$;

revoke all on function private.require_operator() from public;
grant execute on function private.require_operator() to authenticated;

-- -----------------------------------------------------------------------------
-- Feedback: anyone signed in can send it; only the founder reads it.
-- -----------------------------------------------------------------------------
create table public.feedback (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  organization_id uuid references public.organizations (id) on delete set null,
  page            text check (page is null or (page ~ '^/' and char_length(page) <= 200)),
  message         text not null check (char_length(btrim(message)) between 1 and 2000),
  done            boolean not null default false,
  created_at      timestamptz not null default now()
);

create index feedback_created_idx on public.feedback (created_at desc);
create index feedback_user_idx on public.feedback (user_id, created_at desc);

alter table public.feedback enable row level security;
revoke all on table public.feedback from anon, authenticated;
grant insert (organization_id, page, message) on table public.feedback to authenticated;

create policy feedback_insert on public.feedback
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (organization_id is null or (select private.is_member(organization_id)))
  );

create function private.feedback_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.user_id := auth.uid();
  new.message := btrim(new.message);
  new.done := false;
  if (select count(*) from public.feedback f
      where f.user_id = new.user_id and f.created_at > now() - interval '1 day') >= 10 then
    raise exception 'too much feedback today';
  end if;
  return new;
end;
$$;

create trigger feedback_before_insert
  before insert on public.feedback
  for each row execute function private.feedback_before_insert();

-- -----------------------------------------------------------------------------
-- Community moderation: the founder removes or keeps a reported post, and
-- can suspend an account (its posts disappear and it can't post or message).
-- -----------------------------------------------------------------------------
create table private.community_decisions (
  post_id    uuid primary key references public.community_posts (id) on delete cascade,
  decision   text not null check (decision in ('removed', 'kept')),
  decided_at timestamptz not null default now()
);

create table private.community_suspensions (
  user_id      uuid primary key references public.profiles (id) on delete cascade,
  suspended_at timestamptz not null default now()
);

alter table private.community_decisions enable row level security;
alter table private.community_suspensions enable row level security;
revoke all on table private.community_decisions, private.community_suspensions from public, anon, authenticated;

-- Hidden: removed by the founder, written by a suspended account, or three
-- reports from different people (counting only reports after a "keep").
create or replace function private.community_post_hidden(p_post_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    exists (select 1 from private.community_decisions d where d.post_id = p_post_id and d.decision = 'removed')
    or exists (select 1 from public.community_posts p
               join private.community_suspensions s on s.user_id = p.author_id
               where p.id = p_post_id)
    or (
      select count(distinct r.reporter_id) >= 3
      from public.community_reports r
      where r.post_id = p_post_id
        and r.created_at > coalesce(
          (select d.decided_at from private.community_decisions d where d.post_id = p_post_id and d.decision = 'kept'),
          '-infinity'::timestamptz)
    );
$$;

create function private.community_not_suspended()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from private.community_suspensions s where s.user_id = auth.uid()) then
    raise exception 'this account can no longer post or send messages' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger community_posts_not_suspended
  before insert on public.community_posts
  for each row execute function private.community_not_suspended();

create trigger community_messages_not_suspended
  before insert on public.community_messages
  for each row execute function private.community_not_suspended();

-- -----------------------------------------------------------------------------
-- What the founder sees
-- -----------------------------------------------------------------------------
create function public.founder_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v jsonb;
begin
  perform private.require_operator();
  select jsonb_build_object(
    'people', (select count(*) from auth.users),
    'people_7d', (select count(*) from auth.users where created_at > now() - interval '7 days'),
    'people_30d', (select count(*) from auth.users where created_at > now() - interval '30 days'),
    'businesses', (select count(*) from public.organizations),
    'businesses_7d', (select count(*) from public.organizations where created_at > now() - interval '7 days'),
    'businesses_30d', (select count(*) from public.organizations where created_at > now() - interval '30 days'),
    'active_30d', (select count(*) from public.organizations o where
                     exists (select 1 from public.quotes q where q.organization_id = o.id and q.created_at > now() - interval '30 days')
                     or exists (select 1 from public.invoices i where i.organization_id = o.id and i.created_at > now() - interval '30 days')),
    'quotes_sent_30d', (select count(*) from public.quotes where sent_at > now() - interval '30 days'),
    'quotes_accepted_30d', (select count(*) from public.quotes where status = 'accepted' and updated_at > now() - interval '30 days'),
    'invoices_sent_30d', (select count(*) from public.invoices where sent_at > now() - interval '30 days'),
    'invoices_paid_30d', (select count(*) from public.invoices where paid_at > now() - interval '30 days'),
    'leads_30d', (select count(*) from public.leads where created_at > now() - interval '30 days'),
    'posts_30d', (select count(*) from public.community_posts where created_at > now() - interval '30 days'),
    'feedback_open', (select count(*) from public.feedback where not done),
    'reports_open', (select count(distinct r.post_id) from public.community_reports r
                     where r.post_id is not null
                       and not exists (select 1 from private.community_decisions d
                                       where d.post_id = r.post_id and d.decided_at >= r.created_at)),
    'weeks', (
      select jsonb_agg(jsonb_build_object(
               'week', to_char(w, 'YYYY-MM-DD'),
               'people', (select count(*) from auth.users u where u.created_at >= w and u.created_at < w + interval '7 days'),
               'businesses', (select count(*) from public.organizations o where o.created_at >= w and o.created_at < w + interval '7 days'))
             order by w)
      from generate_series(date_trunc('week', now()) - interval '11 weeks', date_trunc('week', now()), interval '1 week') w
    )
  ) into v;
  return v;
end;
$$;

create function public.founder_feedback(p_limit integer default 100)
returns table (id uuid, message text, page text, created_at timestamptz, done boolean, sender_name text, sender_email text, business_name text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_operator();
  return query
    select f.id, f.message, f.page, f.created_at, f.done, p.display_name, u.email::text, o.name
    from public.feedback f
    join auth.users u on u.id = f.user_id
    left join public.profiles p on p.id = f.user_id
    left join public.organizations o on o.id = f.organization_id
    order by f.done, f.created_at desc
    limit least(greatest(coalesce(p_limit, 100), 1), 500);
end;
$$;

create function public.founder_mark_feedback(p_id uuid, p_done boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_operator();
  update public.feedback set done = p_done where id = p_id;
end;
$$;

-- Reported posts, most reported first, with what people said.
create function public.founder_reports()
returns table (
  post_id uuid, body text, posted_at timestamptz, author_id uuid, author_name text, author_suspended boolean,
  reports integer, reasons text[], details text[], last_report_at timestamptz, hidden boolean, decision text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_operator();
  return query
    select p.id, p.body, p.created_at, p.author_id, cp.name,
           exists (select 1 from private.community_suspensions s where s.user_id = p.author_id),
           count(distinct r.reporter_id)::integer,
           array_agg(distinct r.reason),
           (array_agg(r.details order by r.created_at desc) filter (where r.details is not null))[1:5],
           max(r.created_at),
           private.community_post_hidden(p.id),
           d.decision
    from public.community_reports r
    join public.community_posts p on p.id = r.post_id
    left join public.community_profiles cp on cp.user_id = p.author_id
    left join private.community_decisions d on d.post_id = p.id
    group by p.id, cp.name, d.decision, d.decided_at
    having d.decided_at is null or max(r.created_at) > d.decided_at
    order by count(distinct r.reporter_id) desc, max(r.created_at) desc
    limit 200;
end;
$$;

-- p_action: 'remove' or 'keep' the post, or 'suspend' / 'unsuspend' its author.
create function public.founder_moderate(p_post_id uuid, p_action text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_author uuid;
begin
  perform private.require_operator();
  select author_id into v_author from public.community_posts where id = p_post_id;
  if v_author is null then
    raise exception 'post not found';
  end if;
  if p_action in ('remove', 'keep') then
    insert into private.community_decisions (post_id, decision, decided_at)
    values (p_post_id, case p_action when 'remove' then 'removed' else 'kept' end, now())
    on conflict (post_id) do update set decision = excluded.decision, decided_at = excluded.decided_at;
  elsif p_action = 'suspend' then
    insert into private.community_suspensions (user_id) values (v_author) on conflict do nothing;
    insert into private.community_decisions (post_id, decision, decided_at)
    values (p_post_id, 'removed', now())
    on conflict (post_id) do update set decision = 'removed', decided_at = now();
  elsif p_action = 'unsuspend' then
    delete from private.community_suspensions where user_id = v_author;
  else
    raise exception 'unknown action';
  end if;
end;
$$;

revoke all on function public.founder_stats() from public, anon;
revoke all on function public.founder_feedback(integer) from public, anon;
revoke all on function public.founder_mark_feedback(uuid, boolean) from public, anon;
revoke all on function public.founder_reports() from public, anon;
revoke all on function public.founder_moderate(uuid, text) from public, anon;
grant execute on function public.founder_stats() to authenticated;
grant execute on function public.founder_feedback(integer) to authenticated;
grant execute on function public.founder_mark_feedback(uuid, boolean) to authenticated;
grant execute on function public.founder_reports() to authenticated;
grant execute on function public.founder_moderate(uuid, text) to authenticated;
