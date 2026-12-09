-- =============================================================================
-- Quote replies
--   * Customers sign an acceptance with their name, and may say why they
--     decline.
--   * A conversation on each quote: the customer asks a question or for a
--     change from the quote link, the business answers from the app. Both
--     sides see the whole thread.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Signed answers
-- -----------------------------------------------------------------------------
alter table public.quotes
  add column accepted_name  text check (accepted_name is null or char_length(accepted_name) between 1 and 120),
  add column decline_reason text check (decline_reason is null or char_length(decline_reason) between 1 and 1000);

-- Neither column is client-writable: only answer_quote() sets them. They are
-- cleared whenever the quote leaves the state they belong to.
create or replace function private.quotes_before_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status <> 'draft' and (
       new.title is distinct from old.title
       or new.customer_name is distinct from old.customer_name
       or new.customer_email is distinct from old.customer_email
       or new.notes is distinct from old.notes
       or new.valid_until is distinct from old.valid_until
     ) then
    raise exception 'quote is locked: move it back to draft to edit it' using errcode = '55000';
  end if;

  if new.status is distinct from old.status then
    new.status_changed_at := now();
    if new.status = 'sent' then
      if not exists (select 1 from public.quote_items i where i.quote_id = new.id) then
        raise exception 'add at least one line before sending' using errcode = '23514';
      end if;
      new.sent_at := now();
      new.responded_at := null;
    elsif new.status in ('accepted', 'declined') then
      new.responded_at := now();
    else
      new.responded_at := null;
    end if;
    if new.status <> 'accepted' then new.accepted_name := null; end if;
    if new.status <> 'declined' then new.decline_reason := null; end if;
  end if;

  new.title := btrim(new.title);
  new.customer_name := btrim(new.customer_name);
  return new;
end;
$$;

-- The customer's answer, with their typed name when accepting and an optional
-- reason when declining. Replaces respond_to_quote, which stays for pages
-- served by older app versions.
create function public.answer_quote(p_public_key text, p_accept boolean, p_name text default null, p_reason text default null)
returns public.quote_status
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_quote public.quotes%rowtype;
  v_tz text;
  v_name text := nullif(btrim(coalesce(p_name, '')), '');
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if p_public_key is null or p_public_key !~ '^[0-9a-f]{32}$' or p_accept is null then
    raise exception 'quote not found' using errcode = 'P0002';
  end if;
  if p_accept and (v_name is null or char_length(v_name) > 120) then
    raise exception 'type your full name to accept' using errcode = '22023';
  end if;
  if not p_accept and v_reason is not null and char_length(v_reason) > 1000 then
    raise exception 'the reason is too long' using errcode = '22001';
  end if;

  select * into v_quote from public.quotes where public_key = p_public_key for update;
  if not found or v_quote.status = 'draft' then
    raise exception 'quote not found' using errcode = 'P0002';
  end if;
  if v_quote.status <> 'sent' then
    raise exception 'this quote has already been answered' using errcode = '55000';
  end if;

  select timezone into v_tz from public.organizations where id = v_quote.organization_id;
  if v_quote.valid_until is not null and v_quote.valid_until < (now() at time zone v_tz)::date then
    raise exception 'this quote has expired' using errcode = '55000';
  end if;

  update public.quotes
  set status = case when p_accept then 'accepted' else 'declined' end::public.quote_status,
      accepted_name = case when p_accept then v_name end,
      decline_reason = case when p_accept then null else v_reason end
  where id = v_quote.id;
  return case when p_accept then 'accepted' else 'declined' end::public.quote_status;
end;
$$;

-- -----------------------------------------------------------------------------
-- Conversation
-- -----------------------------------------------------------------------------
create type public.message_author as enum ('customer', 'business');

create table public.quote_messages (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  quote_id        uuid not null,
  author          public.message_author not null default 'business',
  body            text not null check (char_length(body) between 1 and 2000),
  created_by      uuid references auth.users (id) on delete set null,
  created_at      timestamptz not null default now(),
  constraint quote_messages_quote_same_org
    foreign key (quote_id, organization_id)
    references public.quotes (id, organization_id)
    on delete cascade
);

create index quote_messages_quote_idx on public.quote_messages (quote_id, created_at);
create index quote_messages_org_idx on public.quote_messages (organization_id, created_at desc);

-- Messages written in the app are always the business's: authorship and time
-- are never taken from the client. Only drafts have no conversation.
create function private.quote_messages_before_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.body := btrim(new.body);
  new.created_at := now();
  if current_user = 'authenticated' then
    new.author := 'business';
    new.created_by := auth.uid();
    if exists (select 1 from public.quotes q where q.id = new.quote_id and q.status = 'draft') then
      raise exception 'send the quote before replying' using errcode = '55000';
    end if;
  end if;
  return new;
end;
$$;

create trigger quote_messages_before_insert
  before insert on public.quote_messages
  for each row execute function private.quote_messages_before_insert();

revoke all on table public.quote_messages from anon, authenticated;
grant select on table public.quote_messages to authenticated;
grant insert (organization_id, quote_id, body) on table public.quote_messages to authenticated;

alter table public.quote_messages enable row level security;

create policy quote_messages_select_member on public.quote_messages
  for select to authenticated
  using ((select private.is_member(organization_id)));

create policy quote_messages_insert_writer on public.quote_messages
  for insert to authenticated
  with check ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])));

-- A customer's message, from the quote link. Open while the quote is waiting
-- for an answer or accepted. Basic spam protection: 5 messages per quote per
-- 10 minutes and 50 in total.
create function public.post_quote_message(p_public_key text, p_body text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_quote public.quotes%rowtype;
  v_body text := btrim(coalesce(p_body, ''));
  v_recent integer;
  v_total integer;
begin
  if p_public_key is null or p_public_key !~ '^[0-9a-f]{32}$' then
    raise exception 'quote not found' using errcode = 'P0002';
  end if;
  if char_length(v_body) = 0 then
    raise exception 'write a message first' using errcode = '22023';
  end if;
  if char_length(v_body) > 2000 then
    raise exception 'the message is too long' using errcode = '22001';
  end if;

  select * into v_quote from public.quotes where public_key = p_public_key for update;
  if not found or v_quote.status = 'draft' then
    raise exception 'quote not found' using errcode = 'P0002';
  end if;
  if v_quote.status not in ('sent', 'accepted') then
    raise exception 'this quote is closed for messages' using errcode = '55000';
  end if;

  select count(*) filter (where created_at > now() - interval '10 minutes'), count(*)
  into v_recent, v_total
  from public.quote_messages
  where quote_id = v_quote.id and author = 'customer';
  if v_recent >= 5 or v_total >= 50 then
    raise exception 'too many messages, please try again later' using errcode = '54000';
  end if;

  insert into public.quote_messages (organization_id, quote_id, author, body)
  values (v_quote.organization_id, v_quote.id, 'customer', v_body);
end;
$$;

-- -----------------------------------------------------------------------------
-- The customer's page shows the signed answer and the conversation
-- -----------------------------------------------------------------------------
create or replace function public.get_public_quote(p_public_key text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'organization_name', o.name,
    'business', jsonb_build_object(
      'address', o.business_address,
      'tax_id', o.tax_id,
      'phone', o.contact_phone,
      'email', o.contact_email
    ),
    'number', q.number,
    'title', q.title,
    'customer_name', q.customer_name,
    'notes', q.notes,
    'valid_until', q.valid_until,
    'currency_code', q.currency_code,
    'status', q.status,
    'subtotal_minor', q.subtotal_minor,
    'tax_minor', q.tax_minor,
    'total_minor', q.total_minor,
    'sent_at', q.sent_at,
    'responded_at', q.responded_at,
    'accepted_name', q.accepted_name,
    'decline_reason', q.decline_reason,
    'expired', q.status = 'sent' and q.valid_until is not null
               and q.valid_until < (now() at time zone o.timezone)::date,
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
               'description', i.description,
               'quantity', i.quantity,
               'unit_price_minor', i.unit_price_minor,
               'tax_rate_bp', i.tax_rate_bp,
               'subtotal_minor', i.subtotal_minor
             ) order by i.position, i.created_at)
      from public.quote_items i
      where i.quote_id = q.id
    ), '[]'::jsonb),
    'messages', coalesce((
      select jsonb_agg(jsonb_build_object(
               'author', m.author,
               'body', m.body,
               'created_at', m.created_at
             ) order by m.created_at)
      from public.quote_messages m
      where m.quote_id = q.id
    ), '[]'::jsonb)
  )
  from public.quotes q
  join public.organizations o on o.id = q.organization_id
  where p_public_key ~ '^[0-9a-f]{32}$'
    and q.public_key = p_public_key
    and q.status <> 'draft';
$$;

-- -----------------------------------------------------------------------------
-- Audit: that a message was written, never what it says
-- -----------------------------------------------------------------------------
create function private.audit_quote_messages()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.write_audit(new.organization_id, 'quote.message_added', 'quote', new.quote_id,
    jsonb_build_object('author', new.author));
  return null;
end;
$$;

create trigger quote_messages_audit
  after insert on public.quote_messages
  for each row execute function private.audit_quote_messages();

-- -----------------------------------------------------------------------------
-- Function privileges
-- -----------------------------------------------------------------------------
revoke execute on function
  public.answer_quote(text, boolean, text, text),
  public.post_quote_message(text, text),
  private.quote_messages_before_insert(),
  private.audit_quote_messages()
from public, anon, authenticated;

grant execute on function public.answer_quote(text, boolean, text, text) to anon, authenticated;
grant execute on function public.post_quote_message(text, text) to anon, authenticated;
