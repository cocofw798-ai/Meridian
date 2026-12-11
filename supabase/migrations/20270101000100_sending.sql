-- =============================================================================
-- Meridian — sending email and text messages from the app
--
-- Off until the server has an email account (Resend) or a text-message
-- account (Twilio); see docs/SENDING.md. Then:
--   * people send a quote or invoice straight to the customer's email or
--     phone (begin_outbound, then finish_outbound once the provider answered);
--   * once a day the server sends automatic reminders for businesses that
--     switched them on: overdue invoices, unanswered quotes and tomorrow's
--     bookings (due_reminders, claim_reminder, finish_reminder: server only).
--
-- The database picks the recipient from the document itself, so a send can
-- only ever reach that document's own customer, and it caps how many
-- messages a business sends a day.
-- =============================================================================

alter table public.organizations
  add column remind_by_email boolean not null default false,
  add column remind_by_sms   boolean not null default false;

grant update (remind_by_email, remind_by_sms) on table public.organizations to authenticated;

create table public.outbound_messages (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  channel         text not null check (channel in ('email', 'sms')),
  target_type     text not null check (target_type in ('quote', 'invoice', 'booking')),
  target_id       uuid not null,
  recipient       text not null check (char_length(recipient) between 3 and 254),
  automatic       boolean not null default false,
  status          text not null default 'sending' check (status in ('sending', 'sent', 'failed')),
  error           text check (error is null or char_length(error) <= 300),
  sent_by         uuid references auth.users (id) on delete set null,
  created_at      timestamptz not null default now()
);

create index outbound_messages_org_idx on public.outbound_messages (organization_id, channel, created_at desc);
create index outbound_messages_target_idx on public.outbound_messages (target_id, created_at desc);

alter table public.outbound_messages enable row level security;

-- Everyone in the business sees what was sent; nobody writes rows directly.
create policy outbound_messages_select on public.outbound_messages
  for select to authenticated using ((select private.is_member(organization_id)));

revoke all on table public.outbound_messages from anon, authenticated;
grant select on table public.outbound_messages to authenticated;
grant select on table public.outbound_messages to service_role;

-- Messages a business may send per channel in any 24 hours, by hand and
-- automatically together. Keeps a mistake (or abuse) from running up costs.
create function private.outbound_daily_limit(p_channel text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case p_channel when 'email' then 100 else 25 end;
$$;

create function private.outbound_sent_today(p_organization_id uuid, p_channel text)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select count(*) from public.outbound_messages m
   where m.organization_id = p_organization_id
     and m.channel = p_channel
     and m.status <> 'failed'
     and m.created_at > now() - interval '1 day';
$$;

-- -----------------------------------------------------------------------------
-- Sending by hand
-- -----------------------------------------------------------------------------

-- Checks the person may send, finds the customer's address on the document,
-- applies the limits and records the message as 'sending'. The server then
-- sends it and calls finish_outbound.
create function public.begin_outbound(
  p_organization_id uuid,
  p_channel text,
  p_target_type text,
  p_target_id uuid
)
returns table (message_id uuid, send_to text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_to text;
  v_id uuid;
begin
  if not private.has_role(p_organization_id, array['owner', 'admin', 'member']::public.org_role[]) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_channel is null or p_channel not in ('email', 'sms') then
    raise exception 'unknown channel' using errcode = '22023';
  end if;

  if p_target_type = 'quote' then
    select case when p_channel = 'email' then q.customer_email else coalesce(c.phone, l.phone) end
      into v_to
      from public.quotes q
      left join public.contacts c on c.id = q.contact_id and c.organization_id = q.organization_id
      left join public.leads l on l.id = q.lead_id and l.organization_id = q.organization_id
     where q.id = p_target_id and q.organization_id = p_organization_id and q.status = 'sent';
  elsif p_target_type = 'invoice' then
    select case when p_channel = 'email' then i.customer_email else c.phone end
      into v_to
      from public.invoices i
      left join public.contacts c on c.id = i.contact_id and c.organization_id = i.organization_id
     where i.id = p_target_id and i.organization_id = p_organization_id and i.status::text in ('sent', 'issued');
  else
    raise exception 'unknown document' using errcode = '22023';
  end if;

  if not found then
    raise exception 'only a sent document can be sent to the customer' using errcode = '55000';
  end if;
  v_to := nullif(btrim(v_to), '');
  if v_to is null then
    raise exception 'no % for this customer', case when p_channel = 'email' then 'email address' else 'phone number' end
      using errcode = '55000';
  end if;

  -- One send at a time per business, so the limits below can't be raced.
  perform 1 from public.organizations o where o.id = p_organization_id for update;

  if private.outbound_sent_today(p_organization_id, p_channel) >= private.outbound_daily_limit(p_channel) then
    raise exception 'daily sending limit reached' using errcode = '54000';
  end if;
  if (select count(*) from public.outbound_messages m
       where m.target_id = p_target_id and m.channel = p_channel and not m.automatic
         and m.status <> 'failed' and m.created_at > now() - interval '1 day') >= 3 then
    raise exception 'already sent 3 times today' using errcode = '54000';
  end if;

  insert into public.outbound_messages (organization_id, channel, target_type, target_id, recipient, sent_by)
  values (p_organization_id, p_channel, p_target_type, p_target_id, left(v_to, 254), auth.uid())
  returning id into v_id;

  return query select v_id, v_to;
end;
$$;

revoke all on function public.begin_outbound(uuid, text, text, uuid) from public, anon;
grant execute on function public.begin_outbound(uuid, text, text, uuid) to authenticated;

-- Records how the send went. Only the person who started it can finish it,
-- once. A sent message counts as a reminder, so "Your day" waits a few days.
create function public.finish_outbound(p_message_id uuid, p_ok boolean, p_error text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_type text;
  v_target uuid;
begin
  update public.outbound_messages m
     set status = case when p_ok then 'sent' else 'failed' end,
         error = case when p_ok then null else left(coalesce(p_error, 'failed'), 300) end
   where m.id = p_message_id
     and m.sent_by = auth.uid()
     and m.status = 'sending'
  returning m.target_type, m.target_id into v_type, v_target;

  if found and p_ok then
    perform private.stamp_reminded(v_type, v_target);
  end if;
end;
$$;

revoke all on function public.finish_outbound(uuid, boolean, text) from public, anon;
grant execute on function public.finish_outbound(uuid, boolean, text) to authenticated;

create function private.stamp_reminded(p_type text, p_target uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_type = 'quote' then
    update public.quotes set reminded_at = now() where id = p_target and status = 'sent';
  elsif p_type = 'invoice' then
    update public.invoices set reminded_at = now() where id = p_target and status = 'sent';
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- Automatic reminders (the daily server job only)
-- -----------------------------------------------------------------------------

-- Everything due a reminder today, for businesses that switched them on:
--   * invoices past their due date: the day after, then weekly, at most 3
--     times and for at most 90 days, and not within 3 days of a reminder
--     sent by hand;
--   * quotes sent 3 to 30 days ago with no answer and no conversation: once;
--   * confirmed bookings that start tomorrow (in the business's time zone).
create function public.due_reminders()
returns table (
  organization_id   uuid,
  organization_name text,
  reply_to          text,
  business_phone    text,
  timezone          text,
  channel           text,
  target_type       text,
  target_id         uuid,
  recipient         text,
  customer_name     text,
  number            integer,
  title             text,
  public_key        text,
  total_minor       bigint,
  currency_code     text,
  due_date          date,
  starts_at         timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  with orgs as (
    -- Replies go to the business: its contact email, or else the owner's.
    select o.id, o.name,
           coalesce(nullif(btrim(o.contact_email), ''),
                    (select u.email::text from public.organization_memberships om
                       join auth.users u on u.id = om.user_id
                      where om.organization_id = o.id and om.role = 'owner'
                      order by om.created_at limit 1)) as contact_email,
           o.contact_phone, o.timezone,
           (now() at time zone o.timezone)::date as today, ch.channel
      from public.organizations o
     cross join lateral (values ('email'), ('sms')) as ch (channel)
     where (ch.channel = 'email' and o.remind_by_email)
        or (ch.channel = 'sms' and o.remind_by_sms)
  ),
  due as (
    select o.id as org_id, o.name, o.contact_email, o.contact_phone, o.timezone, o.channel,
           'invoice'::text as target_type, i.id as target_id,
           case when o.channel = 'email' then i.customer_email else c.phone end as recipient,
           i.customer_name, i.number, i.title, i.public_key, i.total_minor, i.currency_code,
           i.due_date, null::timestamptz as starts_at
      from orgs o
      join public.invoices i on i.organization_id = o.id
      left join public.contacts c on c.id = i.contact_id and c.organization_id = i.organization_id
     where i.status = 'sent'
       and i.due_date < o.today
       and i.due_date >= o.today - 90
       and (i.reminded_at is null or i.reminded_at < now() - interval '3 days')
       and (select count(*) from public.outbound_messages m
             where m.target_id = i.id and m.channel = o.channel and m.automatic) < 3
       and not exists (select 1 from public.outbound_messages m
             where m.target_id = i.id and m.automatic and m.status <> 'failed'
               and m.created_at > now() - interval '6 days 20 hours')

    union all

    select o.id, o.name, o.contact_email, o.contact_phone, o.timezone, o.channel,
           'quote', q.id,
           case when o.channel = 'email' then q.customer_email else coalesce(c.phone, l.phone) end,
           q.customer_name, q.number, q.title, q.public_key, q.total_minor, q.currency_code,
           q.valid_until, null
      from orgs o
      join public.quotes q on q.organization_id = o.id
      left join public.contacts c on c.id = q.contact_id and c.organization_id = q.organization_id
      left join public.leads l on l.id = q.lead_id and l.organization_id = q.organization_id
     where q.status = 'sent'
       and q.sent_at < now() - interval '3 days'
       and q.sent_at > now() - interval '30 days'
       and (q.valid_until is null or q.valid_until >= o.today)
       and (q.reminded_at is null or q.reminded_at < now() - interval '3 days')
       and not exists (select 1 from public.quote_messages qm where qm.quote_id = q.id)
       and not exists (select 1 from public.outbound_messages m
             where m.target_id = q.id and m.channel = o.channel and m.automatic)

    union all

    select o.id, o.name, o.contact_email, o.contact_phone, o.timezone, o.channel,
           'booking', b.id,
           case when o.channel = 'email' then b.email else b.phone end,
           b.name, null, null, null, null, null,
           null, b.starts_at
      from orgs o
      join public.bookings b on b.organization_id = o.id
     where b.status = 'confirmed'
       and (b.starts_at at time zone o.timezone)::date = o.today + 1
       and not exists (select 1 from public.outbound_messages m
             where m.target_id = b.id and m.channel = o.channel and m.automatic)
  )
  select d.org_id, d.name, d.contact_email, d.contact_phone, d.timezone, d.channel,
         d.target_type, d.target_id, btrim(d.recipient),
         d.customer_name, d.number, d.title, d.public_key, d.total_minor, d.currency_code,
         d.due_date, d.starts_at
    from due d
   where nullif(btrim(d.recipient), '') is not null
   order by d.org_id, d.target_type
   limit 1000;
$$;

revoke all on function public.due_reminders() from public, anon, authenticated;
grant execute on function public.due_reminders() to service_role;

-- Records one automatic reminder as 'sending' before it goes out. Returns
-- null (send nothing) when the same reminder was already claimed in the last
-- 20 hours, so a job that runs twice can't send twice, or when the business
-- reached its daily limit.
create function public.claim_reminder(
  p_organization_id uuid,
  p_channel text,
  p_target_type text,
  p_target_id uuid,
  p_recipient text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if p_channel not in ('email', 'sms') or p_target_type not in ('quote', 'invoice', 'booking') then
    raise exception 'bad reminder' using errcode = '22023';
  end if;
  perform 1 from public.organizations o where o.id = p_organization_id for update;
  if exists (select 1 from public.outbound_messages m
              where m.target_id = p_target_id and m.channel = p_channel and m.automatic
                and m.created_at > now() - interval '20 hours') then
    return null;
  end if;
  if private.outbound_sent_today(p_organization_id, p_channel) >= private.outbound_daily_limit(p_channel) then
    return null;
  end if;
  insert into public.outbound_messages (organization_id, channel, target_type, target_id, recipient, automatic)
  values (p_organization_id, p_channel, p_target_type, p_target_id, left(p_recipient, 254), true)
  returning id into v_id;
  return v_id;
end;
$$;

revoke all on function public.claim_reminder(uuid, text, text, uuid, text) from public, anon, authenticated;
grant execute on function public.claim_reminder(uuid, text, text, uuid, text) to service_role;

create function public.finish_reminder(p_message_id uuid, p_ok boolean, p_error text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_type text;
  v_target uuid;
begin
  update public.outbound_messages m
     set status = case when p_ok then 'sent' else 'failed' end,
         error = case when p_ok then null else left(coalesce(p_error, 'failed'), 300) end
   where m.id = p_message_id and m.automatic and m.status = 'sending'
  returning m.target_type, m.target_id into v_type, v_target;

  if found and p_ok then
    perform private.stamp_reminded(v_type, v_target);
  end if;
end;
$$;

revoke all on function public.finish_reminder(uuid, boolean, text) from public, anon, authenticated;
grant execute on function public.finish_reminder(uuid, boolean, text) to service_role;

revoke execute on function
  private.outbound_daily_limit(text),
  private.outbound_sent_today(uuid, text),
  private.stamp_reminded(text, uuid)
from public, anon, authenticated;
