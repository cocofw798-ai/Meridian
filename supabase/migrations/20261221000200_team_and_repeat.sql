-- =============================================================================
-- Meridian — Team: leads assigned to people. Pro and Team: repeat invoices.
--
-- Assigning: on Team, any member who can edit leads can give a lead to
-- someone in the business. People who leave lose their assignments.
--
-- Repeat invoices: a schedule copies an invoice as a new draft every 1, 3, 6
-- or 12 months. Copies are made when someone opens the business on or after
-- the date (run_invoice_schedules), so they're waiting as drafts to check and
-- send. Schedules pause while the business is on Free.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Assigning leads
-- -----------------------------------------------------------------------------
alter table public.leads add column assigned_to uuid references auth.users (id) on delete set null;

create index leads_assigned_idx on public.leads (organization_id, assigned_to) where assigned_to is not null;

grant update (assigned_to) on table public.leads to authenticated;

create function private.leads_check_assignee()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.assigned_to is not distinct from old.assigned_to or new.assigned_to is null then
    return new;
  end if;
  if private.organization_plan(new.organization_id) <> 'team' then
    raise exception 'assigning leads is part of team' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.organization_memberships m
                  where m.organization_id = new.organization_id and m.user_id = new.assigned_to) then
    raise exception 'assign the lead to someone in this business' using errcode = 'P0001';
  end if;
  perform private.write_audit(new.organization_id, 'lead.assigned', 'lead', new.id,
    jsonb_build_object('to', new.assigned_to, 'name', new.name));
  return new;
end;
$$;

create trigger leads_check_assignee
  before update of assigned_to on public.leads
  for each row execute function private.leads_check_assignee();

create function private.unassign_leaving_member()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.leads set assigned_to = null
   where organization_id = old.organization_id and assigned_to = old.user_id;
  return old;
end;
$$;

create trigger organization_memberships_unassign
  after delete on public.organization_memberships
  for each row execute function private.unassign_leaving_member();

-- -----------------------------------------------------------------------------
-- Repeat invoices
-- -----------------------------------------------------------------------------
create table public.invoice_schedules (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  invoice_id      uuid not null unique,
  every_months    smallint not null check (every_months in (1, 3, 6, 12)),
  -- Copies fall on start_date, then every few months after it, so month ends
  -- don't drift (31 Jan, 28 Feb, 31 Mar...).
  start_date      date not null,
  runs            integer not null default 0 check (runs >= 0),
  next_date       date not null,
  last_invoice_id uuid,
  created_by      uuid references auth.users (id) on delete set null,
  created_at      timestamptz not null default now(),
  constraint invoice_schedules_invoice_same_org
    foreign key (invoice_id, organization_id)
    references public.invoices (id, organization_id)
    on delete cascade
);

create index invoice_schedules_due_idx on public.invoice_schedules (organization_id, next_date);

alter table public.invoice_schedules enable row level security;

create policy invoice_schedules_select_member on public.invoice_schedules
  for select to authenticated
  using ((select private.is_member(organization_id)));

create policy invoice_schedules_insert_writer on public.invoice_schedules
  for insert to authenticated
  with check ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])));

create policy invoice_schedules_update_writer on public.invoice_schedules
  for update to authenticated
  using ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])))
  with check ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])));

create policy invoice_schedules_delete_writer on public.invoice_schedules
  for delete to authenticated
  using ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])));

revoke all on table public.invoice_schedules from anon, authenticated;
grant select, delete on table public.invoice_schedules to authenticated;
grant insert (organization_id, invoice_id, every_months, start_date) on table public.invoice_schedules to authenticated;
grant update (every_months, start_date) on table public.invoice_schedules to authenticated;

-- People set the start date and how often; the database keeps the rest.
create function private.invoice_schedules_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date;
begin
  if tg_op = 'UPDATE'
     and new.start_date is not distinct from old.start_date
     and new.every_months is not distinct from old.every_months then
    -- Bookkeeping by run_invoice_schedules (people can't update those
    -- columns: no grant).
    new.organization_id := old.organization_id;
    new.invoice_id := old.invoice_id;
    new.created_by := old.created_by;
    new.created_at := old.created_at;
    return new;
  end if;
  if private.organization_plan(new.organization_id) = 'free' then
    raise exception 'repeat invoices are part of pro' using errcode = 'P0001';
  end if;
  select (now() at time zone o.timezone)::date into v_today from public.organizations o where o.id = new.organization_id;
  if tg_op = 'INSERT' then
    if (select count(*) from public.invoice_schedules s where s.organization_id = new.organization_id) >= 100 then
      raise exception 'a business can repeat up to 100 invoices' using errcode = 'P0001';
    end if;
    new.created_by := auth.uid();
    new.created_at := now();
    new.last_invoice_id := null;
  else
    new.organization_id := old.organization_id;
    new.invoice_id := old.invoice_id;
    new.created_by := old.created_by;
    new.created_at := old.created_at;
    new.last_invoice_id := old.last_invoice_id;
  end if;
  if new.start_date < v_today or new.start_date > v_today + 366 then
    raise exception 'choose a date in the next year' using errcode = 'P0001';
  end if;
  new.runs := 0;
  new.next_date := new.start_date;
  return new;
end;
$$;

create trigger invoice_schedules_before_write
  before insert or update on public.invoice_schedules
  for each row execute function private.invoice_schedules_before_write();

-- Makes the copies that are due. Returns how many were made. Safe to call on
-- every visit: does nothing for viewers, outsiders or businesses on Free.
create function public.run_invoice_schedules(p_organization_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date;
  v_made  integer := 0;
  v_new   uuid;
  v_runs  integer;
  v_next  date;
  s       public.invoice_schedules;
begin
  if not private.has_role(p_organization_id, array['owner', 'admin', 'member']::public.org_role[]) then
    return 0;
  end if;
  if private.organization_plan(p_organization_id) = 'free' then
    return 0;
  end if;
  select (now() at time zone o.timezone)::date into v_today from public.organizations o where o.id = p_organization_id;

  for s in
    select * from public.invoice_schedules
     where organization_id = p_organization_id and next_date <= v_today
     order by next_date
     for update skip locked
  loop
    insert into public.invoices (organization_id, title, customer_name, customer_email, notes, contact_id, customer_address)
    select i.organization_id, i.title, i.customer_name, i.customer_email, i.notes, i.contact_id, i.customer_address
      from public.invoices i
     where i.id = s.invoice_id
    returning id into v_new;

    insert into public.invoice_items (organization_id, invoice_id, position, description, quantity, unit_price_minor, tax_rate_bp)
    select it.organization_id, v_new, it.position, it.description, it.quantity, it.unit_price_minor, it.tax_rate_bp
      from public.invoice_items it
     where it.invoice_id = s.invoice_id;

    -- One copy per visit, even after a long gap: move on to the next date
    -- that's still ahead.
    v_runs := s.runs;
    loop
      v_runs := v_runs + 1;
      v_next := (s.start_date + pg_catalog.make_interval(months => s.every_months * v_runs))::date;
      exit when v_next > v_today;
    end loop;

    update public.invoice_schedules
       set runs = v_runs, next_date = v_next, last_invoice_id = v_new
     where id = s.id;

    perform private.write_audit(p_organization_id, 'invoice.repeated', 'invoice', v_new,
      jsonb_build_object('from', s.invoice_id));
    v_made := v_made + 1;
  end loop;
  return v_made;
end;
$$;

revoke execute on function public.run_invoice_schedules(uuid) from public, anon, authenticated;
grant execute on function public.run_invoice_schedules(uuid) to authenticated;
