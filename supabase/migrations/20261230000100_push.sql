-- =============================================================================
-- Phone notifications (web push)
--
-- Each phone or computer that switched notifications on keeps one row here.
-- People see and remove only their own. The server sends notifications with
-- the secret key, through two functions only it may call: push_targets finds
-- the devices of everyone in the business a customer just reached, and
-- forget_push_subscription removes a device the push service no longer knows.
-- The signing keys for push live in private, out of reach of the API.
-- =============================================================================

create table public.push_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint   text not null unique check (endpoint ~ '^https://' and length(endpoint) <= 1000),
  p256dh     text not null check (p256dh ~ '^[A-Za-z0-9_-]{40,200}$'),
  auth       text not null check (auth ~ '^[A-Za-z0-9_-]{8,100}$'),
  created_at timestamptz not null default now()
);

create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;

create policy push_subscriptions_select on public.push_subscriptions
  for select to authenticated using (user_id = (select auth.uid()));
create policy push_subscriptions_delete on public.push_subscriptions
  for delete to authenticated using (user_id = (select auth.uid()));

revoke all on table public.push_subscriptions from anon, authenticated;
grant select (id, endpoint, created_at), delete on table public.push_subscriptions to authenticated;
-- The server reads a person's own devices to send them a test.
grant select on table public.push_subscriptions to service_role;

-- Save this device for the signed-in person. A device that someone else used
-- before (a shared computer) moves to whoever switched it on last.
create function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'sign in first';
  end if;
  if (select count(*) from public.push_subscriptions where user_id = auth.uid() and endpoint <> p_endpoint) >= 20 then
    raise exception 'too many devices';
  end if;
  delete from public.push_subscriptions where endpoint = p_endpoint;
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
  values (auth.uid(), p_endpoint, p_p256dh, p_auth);
end;
$$;

revoke all on function public.save_push_subscription(text, text, text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text) to authenticated;

-- The devices to tell when a customer reaches a business: through its inquiry
-- form ('form', by the form's key), its business page ('page', by slug) or a
-- quote ('quote', by the quote's key). Server only.
create function public.push_targets(p_kind text, p_ref text)
returns table (endpoint text, p256dh text, auth text, organization_id uuid, target_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  with target as (
    select f.organization_id, null::uuid as target_id
      from public.inquiry_forms f where p_kind = 'form' and f.public_key = p_ref
    union all
    select p.organization_id, null::uuid
      from public.business_pages p where p_kind = 'page' and p.slug = p_ref
    union all
    select q.organization_id, q.id
      from public.quotes q where p_kind = 'quote' and q.public_key = p_ref
  )
  select s.endpoint, s.p256dh, s.auth, t.organization_id, t.target_id
  from target t
  join public.organization_memberships m on m.organization_id = t.organization_id
  join public.push_subscriptions s on s.user_id = m.user_id
  limit 200;
$$;

revoke all on function public.push_targets(text, text) from public, anon, authenticated;
grant execute on function public.push_targets(text, text) to service_role;

create function public.forget_push_subscription(p_endpoint text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.push_subscriptions where endpoint = p_endpoint;
$$;

revoke all on function public.forget_push_subscription(text) from public, anon, authenticated;
grant execute on function public.forget_push_subscription(text) to service_role;

-- The key pair that signs every push. Made once by the server and kept here.
create table private.push_keys (
  id          boolean primary key default true check (id),
  public_key  text not null,
  private_key text not null,
  created_at  timestamptz not null default now()
);

alter table private.push_keys enable row level security;
revoke all on table private.push_keys from public, anon, authenticated;

-- Returns the stored pair, storing the one offered first if there is none yet.
create function public.push_keys(p_public text default null, p_private text default null)
returns table (public_key text, private_key text)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_public is not null and p_private is not null then
    insert into private.push_keys (public_key, private_key)
    values (p_public, p_private)
    on conflict (id) do nothing;
  end if;
  return query select k.public_key, k.private_key from private.push_keys k;
end;
$$;

revoke all on function public.push_keys(text, text) from public, anon, authenticated;
grant execute on function public.push_keys(text, text) to service_role;
