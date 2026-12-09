-- =============================================================================
-- Meridian — Example data
--
-- An owner or admin of an EMPTY organization can load realistic example
-- leads, customers, quotes and a draft invoice, to try the app or to demo it
-- to a prospect, and remove it all again with one call.
--
-- Rules:
--   * only owners/admins, only their own organization;
--   * only when the organization has no leads, customers, quotes or invoices;
--   * never creates a SENT invoice, so it never uses up an invoice number
--     (real invoice numbering stays gapless);
--   * every created row is recorded in private.sample_records, and removal
--     deletes exactly those rows (and what cascades from them).
-- =============================================================================

create table private.sample_records (
  organization_id uuid not null references public.organizations (id) on delete cascade,
  entity          text not null check (entity in ('lead', 'contact', 'quote', 'invoice')),
  entity_id       uuid not null,
  primary key (organization_id, entity, entity_id)
);

-- Not reachable by clients at all; only through the functions below.
revoke all on table private.sample_records from public, anon, authenticated;

create function private.require_sample_admin(p_organization_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if not private.has_role(p_organization_id, array['owner', 'admin']::public.org_role[]) then
    raise exception 'insufficient permissions' using errcode = '42501';
  end if;
end;
$$;

-- Members: is there example data in this organization?
create function public.has_sample_data(p_organization_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_member(p_organization_id)
     and exists (select 1 from private.sample_records r where r.organization_id = p_organization_id);
$$;

create function public.load_sample_data(p_organization_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid := p_organization_id;
  l_new uuid; l_contacted uuid; l_quoted uuid; l_won uuid;
  c_won uuid; c_repeat uuid;
  q_sent uuid; q_won uuid; q_draft uuid;
  i_draft uuid;
begin
  perform private.require_sample_admin(v_org);

  -- Serialize with other loads for this organization.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('sample:' || v_org::text, 0));

  if exists (select 1 from public.leads where organization_id = v_org)
     or exists (select 1 from public.contacts where organization_id = v_org)
     or exists (select 1 from public.quotes where organization_id = v_org)
     or exists (select 1 from public.invoices where organization_id = v_org) then
    raise exception 'example data can only be added to an empty organization' using errcode = '55000';
  end if;

  -- Customers
  insert into public.contacts (organization_id, name, email, phone)
  values (v_org, 'Mark Peters', 'mark.peters@example.com', '+31 6 1234 5678') returning id into c_won;
  insert into public.contacts (organization_id, name, email, phone)
  values (v_org, 'Café De Hoek', 'hello@cafedehoek.example', '+31 20 555 0199') returning id into c_repeat;

  -- Leads across the pipeline
  insert into public.leads (organization_id, name, email, phone, message, source)
  values (v_org, 'Sarah Jansen', 'sarah.jansen@example.com', '+31 6 2345 6789',
          'Hi! We''d like our kitchen renovated in March. New cabinets, worktop and tiling. Could you come by for a quote?', 'manual')
  returning id into l_new;
  insert into public.leads (organization_id, name, email, phone, company, message, source, status)
  values (v_org, 'Tom Bakker', 'tom@bakkerbouw.example', '+31 6 3456 7890', 'Bakker Bouw',
          'Looking for a subcontractor for 3 bathroom jobs next quarter.', 'manual', 'contacted')
  returning id into l_contacted;
  insert into public.leads (organization_id, name, email, phone, message, source, status)
  values (v_org, 'Lisa de Vries', 'lisa.devries@example.com', '+31 6 4567 8901',
          'Our bathroom needs a refresh: new tiles, shower and sink.', 'manual', 'contacted')
  returning id into l_quoted;
  insert into public.leads (organization_id, name, email, phone, message, source, status)
  values (v_org, 'Mark Peters', 'mark.peters@example.com', '+31 6 1234 5678',
          'The garden fence blew over in the storm. Can you replace it?', 'manual', 'contacted')
  returning id into l_won;

  insert into public.lead_notes (organization_id, lead_id, body)
  values (v_org, l_contacted, 'Called Tom. Wants a price per bathroom; sending details on Friday.'),
         (v_org, l_quoted, 'Visited on Tuesday. Small room, good access. Quote sent the same day.');

  -- A sent quote (moves Lisa to "quoted")
  insert into public.quotes (organization_id, title, customer_name, customer_email, lead_id, notes, valid_until)
  values (v_org, 'Bathroom refresh', 'Lisa de Vries', 'lisa.devries@example.com', l_quoted,
          'Includes removal of the old tiles and all waste. We can start within 2 weeks of acceptance.',
          current_date + 30)
  returning id into q_sent;
  insert into public.quote_items (organization_id, quote_id, position, description, quantity, unit_price_minor, tax_rate_bp)
  values (v_org, q_sent, 0, 'Labour (hours)', 24, 4500, 2100),
         (v_org, q_sent, 1, 'Wall and floor tiles', 18.5, 3900, 2100),
         (v_org, q_sent, 2, 'Walk-in shower set', 1, 64900, 2100),
         (v_org, q_sent, 3, 'Waste removal', 1, 12500, 2100);
  update public.quotes set status = 'sent' where id = q_sent;

  -- An accepted quote (moves Mark to "won") linked to the customer
  insert into public.quotes (organization_id, title, customer_name, customer_email, lead_id, contact_id, valid_until)
  values (v_org, 'Garden fence replacement', 'Mark Peters', 'mark.peters@example.com', l_won, c_won, current_date + 30)
  returning id into q_won;
  insert into public.quote_items (organization_id, quote_id, position, description, quantity, unit_price_minor, tax_rate_bp)
  values (v_org, q_won, 0, 'Hardwood fence panels (1.8 m)', 12, 8900, 2100),
         (v_org, q_won, 1, 'Concrete posts', 13, 2450, 2100),
         (v_org, q_won, 2, 'Labour (hours)', 14, 4500, 2100);
  update public.quotes set status = 'sent' where id = q_won;
  update public.quotes set status = 'accepted' where id = q_won;
  update public.leads set status = 'won' where id = l_won;

  -- A draft quote for a repeat customer
  insert into public.quotes (organization_id, title, customer_name, customer_email, contact_id)
  values (v_org, 'Terrace awning installation', 'Café De Hoek', 'hello@cafedehoek.example', c_repeat)
  returning id into q_draft;
  insert into public.quote_items (organization_id, quote_id, position, description, quantity, unit_price_minor, tax_rate_bp)
  values (v_org, q_draft, 0, 'Retractable awning 5 m', 1, 189000, 2100),
         (v_org, q_draft, 1, 'Installation', 1, 35000, 2100);

  -- A DRAFT invoice from the accepted quote (never sent: no invoice number used)
  insert into public.invoices (organization_id, quote_id, contact_id, title, customer_name, customer_email)
  values (v_org, q_won, c_won, 'Garden fence replacement', 'Mark Peters', 'mark.peters@example.com')
  returning id into i_draft;
  insert into public.invoice_items (organization_id, invoice_id, position, description, quantity, unit_price_minor, tax_rate_bp)
  select v_org, i_draft, i.position, i.description, i.quantity, i.unit_price_minor, i.tax_rate_bp
  from public.quote_items i where i.quote_id = q_won;

  insert into private.sample_records (organization_id, entity, entity_id)
  values (v_org, 'contact', c_won), (v_org, 'contact', c_repeat),
         (v_org, 'lead', l_new), (v_org, 'lead', l_contacted), (v_org, 'lead', l_quoted), (v_org, 'lead', l_won),
         (v_org, 'quote', q_sent), (v_org, 'quote', q_won), (v_org, 'quote', q_draft),
         (v_org, 'invoice', i_draft);

  perform private.write_audit(v_org, 'sample_data.loaded', 'organization', v_org);
end;
$$;

create function public.remove_sample_data(p_organization_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid := p_organization_id;
begin
  perform private.require_sample_admin(v_org);

  -- Only draft, never-numbered example invoices are removed; if one was sent
  -- in the meantime it is kept (its number must not disappear).
  delete from public.invoices
  where organization_id = v_org and number is null
    and id in (select entity_id from private.sample_records where organization_id = v_org and entity = 'invoice');
  delete from public.quotes
  where organization_id = v_org
    and id in (select entity_id from private.sample_records where organization_id = v_org and entity = 'quote');
  delete from public.leads
  where organization_id = v_org
    and id in (select entity_id from private.sample_records where organization_id = v_org and entity = 'lead');
  delete from public.contacts
  where organization_id = v_org
    and id in (select entity_id from private.sample_records where organization_id = v_org and entity = 'contact');
  delete from private.sample_records where organization_id = v_org;

  perform private.write_audit(v_org, 'sample_data.removed', 'organization', v_org);
end;
$$;

revoke execute on function
  private.require_sample_admin(uuid),
  public.has_sample_data(uuid),
  public.load_sample_data(uuid),
  public.remove_sample_data(uuid)
from public, anon, authenticated;

grant execute on function public.has_sample_data(uuid) to authenticated;
grant execute on function public.load_sample_data(uuid) to authenticated;
grant execute on function public.remove_sample_data(uuid) to authenticated;
