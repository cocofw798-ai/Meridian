-- =============================================================================
-- Reminders: remember when the business last nudged a customer about a sent
-- quote or an unpaid invoice, so "Your day" can drop it for a few days.
--
-- Members set reminded_at by updating the column; the database ignores the
-- value sent and stamps its own clock. It can only be set on a sent
-- document, and it is cleared whenever the status changes.
-- =============================================================================

alter table public.quotes add column reminded_at timestamptz;
alter table public.invoices add column reminded_at timestamptz;

grant update (reminded_at) on table public.quotes to authenticated;
grant update (reminded_at) on table public.invoices to authenticated;

-- One function for both tables: they share the columns it touches.
create function private.reminded_before_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    new.reminded_at := null;
  elsif new.reminded_at is distinct from old.reminded_at then
    if new.reminded_at is not null then
      if new.status <> 'sent' then
        raise exception 'only a sent document can be reminded' using errcode = '55000';
      end if;
      new.reminded_at := now();
    end if;
  end if;
  return new;
end;
$$;

create trigger quotes_reminded_before_update
  before update on public.quotes
  for each row execute function private.reminded_before_update();

create trigger invoices_reminded_before_update
  before update on public.invoices
  for each row execute function private.reminded_before_update();

-- Audit (number only; never the message or the customer's phone).
create function private.audit_reminders()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.reminded_at is not null and new.reminded_at is distinct from old.reminded_at then
    perform private.write_audit(new.organization_id,
      case tg_table_name when 'quotes' then 'quote.reminded' else 'invoice.reminded' end,
      case tg_table_name when 'quotes' then 'quote' else 'invoice' end,
      new.id,
      jsonb_build_object('number', new.number));
  end if;
  return new;
end;
$$;

create trigger quotes_reminded_audit
  after update of reminded_at on public.quotes
  for each row execute function private.audit_reminders();

create trigger invoices_reminded_audit
  after update of reminded_at on public.invoices
  for each row execute function private.audit_reminders();

revoke execute on function
  private.reminded_before_update(),
  private.audit_reminders()
from public, anon, authenticated;
