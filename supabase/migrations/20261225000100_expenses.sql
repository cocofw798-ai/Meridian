-- =============================================================================
-- Expenses, with a photo of the receipt.
--
--   expenses          what the business paid: when, to whom, how much and
--                     the VAT included (for the VAT return), in its own
--                     currency.
--   expense_receipts  the receipt photo, kept apart so lists stay light. Like
--                     the logo it is a small image the browser has already
--                     shrunk and re-encoded (a data URL).
-- =============================================================================

create table public.expenses (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  spent_on        date not null,
  supplier        text not null check (char_length(btrim(supplier)) between 1 and 200),
  description     text check (description is null or char_length(description) <= 500),
  category        text not null default 'other'
                  check (category in ('materials', 'tools', 'vehicle', 'travel', 'phone', 'software',
                                      'office', 'insurance', 'marketing', 'other')),
  amount_minor    bigint not null check (amount_minor > 0 and amount_minor <= 100000000000),
  tax_minor       bigint not null default 0 check (tax_minor >= 0 and tax_minor <= amount_minor),
  currency_code   text not null default 'XXX' check (currency_code ~ '^[A-Z]{3}$'),
  has_receipt     boolean not null default false,
  created_by      uuid references auth.users (id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (id, organization_id)
);

create index expenses_org_spent_idx on public.expenses (organization_id, spent_on desc, created_at desc);

create table public.expense_receipts (
  expense_id      uuid primary key,
  organization_id uuid not null,
  image           text not null check (
                    char_length(image) <= 400000
                    and image ~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$'),
  created_at      timestamptz not null default now(),
  constraint expense_receipts_expense_same_org
    foreign key (expense_id, organization_id) references public.expenses (id, organization_id) on delete cascade
);

create index expense_receipts_org_idx on public.expense_receipts (organization_id);

-- -----------------------------------------------------------------------------
-- Rules
-- -----------------------------------------------------------------------------
create function private.expenses_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date;
begin
  select (now() at time zone o.timezone)::date into v_today from public.organizations o where o.id = new.organization_id;
  if new.spent_on > v_today then
    raise exception 'an expense date cannot be in the future' using errcode = '23514';
  end if;
  if new.spent_on < v_today - 3650 then
    raise exception 'choose an expense date in the last ten years' using errcode = '23514';
  end if;
  new.supplier := btrim(new.supplier);
  new.description := nullif(btrim(new.description), '');
  if tg_op = 'INSERT' then
    select o.currency_code into new.currency_code from public.organizations o where o.id = new.organization_id;
    new.has_receipt := false;
    new.created_by := auth.uid();
    new.created_at := now();
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create trigger expenses_before_write
  before insert or update on public.expenses
  for each row execute function private.expenses_before_write();

create trigger expenses_pin_org
  before update on public.expenses
  for each row execute function private.prevent_organization_change();

create function private.expense_receipts_sync()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.expenses
     set has_receipt = (tg_op <> 'DELETE')
   where id = coalesce(new.expense_id, old.expense_id);
  return null;
end;
$$;

create trigger expense_receipts_sync
  after insert or delete on public.expense_receipts
  for each row execute function private.expense_receipts_sync();

create function private.audit_expenses()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform private.write_audit(new.organization_id, 'expense.created', 'expense', new.id,
      jsonb_build_object('supplier', new.supplier, 'amount_minor', new.amount_minor, 'currency', new.currency_code));
    return new;
  end if;
  if exists (select 1 from public.organizations where id = old.organization_id) then
    perform private.write_audit(old.organization_id, 'expense.deleted', 'expense', old.id,
      jsonb_build_object('supplier', old.supplier, 'amount_minor', old.amount_minor, 'currency', old.currency_code));
  end if;
  return old;
end;
$$;

create trigger expenses_audit
  after insert or delete on public.expenses
  for each row execute function private.audit_expenses();

-- -----------------------------------------------------------------------------
-- Access: everyone in the business sees them; owners, admins and members
-- record them.
-- -----------------------------------------------------------------------------
alter table public.expenses enable row level security;
alter table public.expense_receipts enable row level security;

create policy expenses_select_member on public.expenses
  for select to authenticated
  using ((select private.is_member(organization_id)));
create policy expenses_insert_writer on public.expenses
  for insert to authenticated
  with check ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])));
create policy expenses_update_writer on public.expenses
  for update to authenticated
  using ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])))
  with check ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])));
create policy expenses_delete_writer on public.expenses
  for delete to authenticated
  using ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])));

create policy expense_receipts_select_member on public.expense_receipts
  for select to authenticated
  using ((select private.is_member(organization_id)));
create policy expense_receipts_insert_writer on public.expense_receipts
  for insert to authenticated
  with check ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])));
create policy expense_receipts_delete_writer on public.expense_receipts
  for delete to authenticated
  using ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])));

revoke all on table public.expenses, public.expense_receipts from anon, authenticated;
grant select, delete on table public.expenses to authenticated;
grant insert (organization_id, spent_on, supplier, description, category, amount_minor, tax_minor)
  on table public.expenses to authenticated;
grant update (spent_on, supplier, description, category, amount_minor, tax_minor)
  on table public.expenses to authenticated;
grant select, delete on table public.expense_receipts to authenticated;
grant insert (expense_id, organization_id, image) on table public.expense_receipts to authenticated;

revoke all on function
  private.expenses_before_write(),
  private.expense_receipts_sync(),
  private.audit_expenses()
from public, anon, authenticated;
