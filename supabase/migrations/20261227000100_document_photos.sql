-- =============================================================================
-- Photos on quotes and invoices
--   Up to 8 photos per quote or invoice (the situation now, the finished
--   work, a material sample), each with an optional caption. Stored as
--   small data URLs, shrunk in the browser first. The customer sees them
--   on the quote or invoice link, one photo at a time by its id.
-- =============================================================================

create table public.document_photos (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  quote_id        uuid,
  invoice_id      uuid,
  image           text not null check (
                    char_length(image) <= 350000
                    and image ~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$'
                  ),
  caption         text check (caption is null or char_length(caption) <= 200),
  position        integer not null default 0 check (position between 0 and 100),
  created_by      uuid references auth.users (id) on delete set null,
  created_at      timestamptz not null default now(),
  constraint document_photos_one_document check ((quote_id is null) <> (invoice_id is null)),
  constraint document_photos_quote_same_org
    foreign key (quote_id, organization_id) references public.quotes (id, organization_id) on delete cascade,
  constraint document_photos_invoice_same_org
    foreign key (invoice_id, organization_id) references public.invoices (id, organization_id) on delete cascade
);

create index document_photos_quote_idx on public.document_photos (quote_id, position, created_at) where quote_id is not null;
create index document_photos_invoice_idx on public.document_photos (invoice_id, position, created_at) where invoice_id is not null;
create index document_photos_org_idx on public.document_photos (organization_id);

create function private.document_photos_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if (select count(*) from public.document_photos p
         where (new.quote_id is not null and p.quote_id = new.quote_id)
            or (new.invoice_id is not null and p.invoice_id = new.invoice_id)) >= 8 then
      raise exception 'a quote or invoice can have up to 8 photos' using errcode = '54000';
    end if;
    new.created_by := auth.uid();
    new.created_at := now();
  elsif new.quote_id is distinct from old.quote_id or new.invoice_id is distinct from old.invoice_id then
    raise exception 'a photo cannot be moved to another document' using errcode = '42501';
  end if;
  new.caption := nullif(btrim(coalesce(new.caption, '')), '');
  return new;
end;
$$;

create trigger document_photos_before_write
  before insert or update on public.document_photos
  for each row execute function private.document_photos_before_write();

create trigger document_photos_pin_org
  before update on public.document_photos
  for each row execute function private.prevent_organization_change();

alter table public.document_photos enable row level security;

create policy document_photos_select_member on public.document_photos
  for select to authenticated
  using ((select private.is_member(organization_id)));

create policy document_photos_insert_writer on public.document_photos
  for insert to authenticated
  with check ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])));

create policy document_photos_update_writer on public.document_photos
  for update to authenticated
  using ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])))
  with check ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])));

create policy document_photos_delete_writer on public.document_photos
  for delete to authenticated
  using ((select private.has_role(organization_id, array['owner', 'admin', 'member']::public.org_role[])));

revoke all on table public.document_photos from anon, authenticated;
grant select, delete on table public.document_photos to authenticated;
grant insert (organization_id, quote_id, invoice_id, image, caption, position) on table public.document_photos to authenticated;
grant update (caption, position) on table public.document_photos to authenticated;

-- -----------------------------------------------------------------------------
-- Public: the photos of a sent quote or invoice, by its link
-- -----------------------------------------------------------------------------
create function private.document_for_key(p_key text, out quote_id uuid, out invoice_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select q.id from public.quotes q where q.public_key = p_key and q.status <> 'draft'),
    (select i.id from public.invoices i where i.public_key = p_key and i.status <> 'draft')
  where p_key ~ '^[0-9a-f]{32}$';
$$;

-- The list, without the images: id and caption.
create function public.get_public_photos(p_key text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'caption', p.caption) order by p.position, p.created_at), '[]'::jsonb)
  from private.document_for_key(p_key) d
  join public.document_photos p on p.quote_id = d.quote_id or p.invoice_id = d.invoice_id;
$$;

-- One image.
create function public.get_public_photo(p_key text, p_photo uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.image
  from private.document_for_key(p_key) d
  join public.document_photos p on p.quote_id = d.quote_id or p.invoice_id = d.invoice_id
  where p.id = p_photo;
$$;

revoke execute on function
  private.document_photos_before_write(),
  private.document_for_key(text),
  public.get_public_photos(text),
  public.get_public_photo(text, uuid)
from public, anon, authenticated;

grant execute on function public.get_public_photos(text), public.get_public_photo(text, uuid) to anon, authenticated;
