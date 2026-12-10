-- =============================================================================
-- Invite a business.
--
-- Every business gets its own link (/r/<code>). Someone who signs up through
-- it carries the code in their account (user metadata "ref"), so it survives
-- confirming their email in another browser. The first business they build
-- is recorded as invited by the link's business, which then sees its name,
-- when it joined and whether it has sent its first quote or invoice.
--
-- Reward, while early access lasts: each invited business that has sent its
-- first quote or invoice adds a month to the inviter's early access after
-- paid plans start, up to 12. One person counts once, and nobody counts for
-- a business they are already in.
-- =============================================================================

create table private.referral_codes (
  organization_id uuid primary key references public.organizations (id) on delete cascade,
  code            text not null unique check (code ~ '^[a-hjkmnp-z2-9]{8}$'),
  created_at      timestamptz not null default now()
);

create table private.referrals (
  organization_id uuid primary key references public.organizations (id) on delete cascade,
  referred_by     uuid not null references public.organizations (id) on delete cascade,
  claimed_by      uuid not null unique references auth.users (id) on delete cascade,
  created_at      timestamptz not null default now(),
  check (organization_id <> referred_by)
);

create index referrals_referred_by_idx on private.referrals (referred_by, created_at desc);

-- The business's code, made the first time someone asks for it. No 0/o or
-- 1/l/i, so it reads well out loud.
create function private.ensure_referral_code(p_organization_id uuid)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  c constant text := 'abcdefghjkmnpqrstuvwxyz23456789';
  v_code  text;
  v_bytes bytea;
begin
  select code into v_code from private.referral_codes where organization_id = p_organization_id;
  if v_code is not null then
    return v_code;
  end if;
  loop
    v_bytes := extensions.gen_random_bytes(8);
    v_code := '';
    for i in 0..7 loop
      v_code := v_code || substr(c, (get_byte(v_bytes, i) % 31) + 1, 1);
    end loop;
    begin
      insert into private.referral_codes (organization_id, code) values (p_organization_id, v_code)
      on conflict (organization_id) do nothing;
      select code into v_code from private.referral_codes where organization_id = p_organization_id;
      return v_code;
    exception when unique_violation then
      -- Another business has this code: draw again.
    end;
  end loop;
end;
$$;

-- An invited business counts once it has sent a real quote or invoice
-- (example data doesn't count).
create function private.referral_counts(p_organization_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
           select 1 from public.quotes q
            where q.organization_id = p_organization_id
              and q.status <> 'draft'
              and not exists (select 1 from private.sample_records s
                               where s.organization_id = q.organization_id and s.entity = 'quote' and s.entity_id = q.id))
      or exists (
           select 1 from public.invoices i
            where i.organization_id = p_organization_id
              and i.status in ('sent', 'paid')
              and not exists (select 1 from private.sample_records s
                               where s.organization_id = i.organization_id and s.entity = 'invoice' and s.entity_id = i.id));
$$;

-- Months of early access earned by inviting: one per business that counts, up to 12.
create function private.referral_months(p_organization_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select least(12, count(*))::integer
    from private.referrals r
   where r.referred_by = p_organization_id
     and private.referral_counts(r.organization_id);
$$;

-- Businesses that existed when paid plans started keep early access for 30
-- days, plus a month for each business they invited that counts.
create or replace function private.early_access_until(p_organization_id uuid)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select e.ends
    from (select l.started_at + interval '30 days' + interval '1 month' * private.referral_months(o.id) as ends
            from private.plan_launch l
            join public.organizations o on o.id = p_organization_id
           where l.started_at is not null
             and o.created_at < l.started_at) e
   where now() < e.ends;
$$;

-- When someone builds a business, record who invited them, if anyone.
create function private.record_referral()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := auth.uid();
  v_ref  text;
  v_from uuid;
begin
  if v_uid is null then
    return null;
  end if;
  select u.raw_user_meta_data ->> 'ref' into v_ref from auth.users u where u.id = v_uid;
  if v_ref is null or v_ref !~ '^[a-hjkmnp-z2-9]{8}$' then
    return null;
  end if;
  select c.organization_id into v_from from private.referral_codes c where c.code = v_ref;
  if v_from is null or v_from = new.id then
    return null;
  end if;
  if exists (select 1 from public.organization_memberships m where m.organization_id = v_from and m.user_id = v_uid) then
    return null;
  end if;
  insert into private.referrals (organization_id, referred_by, claimed_by)
  values (new.id, v_from, v_uid)
  on conflict do nothing;
  return null;
end;
$$;

create trigger organizations_record_referral
  after insert on public.organizations
  for each row execute function private.record_referral();

-- For the invite page: which business sent the link. Name only.
create function public.get_referral_invite(p_code text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select o.name
    from private.referral_codes c
    join public.organizations o on o.id = c.organization_id
   where p_code ~ '^[a-hjkmnp-z2-9]{8}$'
     and c.code = p_code;
$$;

-- For members: the business's code and who joined with it.
create function public.get_referrals(p_organization_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_code   text;
  v_joined jsonb;
begin
  if not private.is_member(p_organization_id) then
    return null;
  end if;
  v_code := private.ensure_referral_code(p_organization_id);
  select coalesce(jsonb_agg(jsonb_build_object(
           'name', o.name,
           'joined_at', r.created_at,
           'counts', private.referral_counts(r.organization_id)) order by r.created_at desc), '[]'::jsonb)
    into v_joined
    from (select * from private.referrals
           where referred_by = p_organization_id
           order by created_at desc
           limit 50) r
    join public.organizations o on o.id = r.organization_id;
  return jsonb_build_object(
    'code', v_code,
    'joined', v_joined,
    'total', (select count(*) from private.referrals where referred_by = p_organization_id),
    'months', private.referral_months(p_organization_id)
  );
end;
$$;

revoke all on table private.referral_codes, private.referrals from public, anon, authenticated;
revoke all on function
  private.ensure_referral_code(uuid),
  private.referral_counts(uuid),
  private.referral_months(uuid),
  private.record_referral(),
  public.get_referral_invite(text),
  public.get_referrals(uuid)
from public, anon, authenticated;
grant execute on function public.get_referral_invite(text) to anon, authenticated;
grant execute on function public.get_referrals(uuid) to authenticated;
