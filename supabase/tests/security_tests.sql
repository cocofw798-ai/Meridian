-- =============================================================================
-- Meridian M0 — database security tests
--
-- What this proves: the database itself (RLS policies, grants, functions)
-- enforces tenant isolation and role permissions, independent of the app.
--
-- How it runs:
--   * Everything happens inside ONE transaction that is ROLLED BACK at the
--     end, so test users and data never persist.
--   * Each "login" switches to the real `authenticated` (or `anon`) role and
--     sets the JWT claims exactly as Supabase's API gateway does.
--   * The first failing assertion raises an error and aborts the script.
--     If you see "ALL SECURITY TESTS PASSED" at the end, every test passed.
--
-- Where it runs:
--   * Locally / CI:   ./scripts/test-db.sh   (plain PostgreSQL + a stub of
--                     Supabase's auth schema)
--   * Real Supabase:  paste this whole file into Dashboard -> SQL Editor and
--                     press Run. It rolls back, so it leaves no data behind.
--                     Run it on a development project, not production.
-- =============================================================================

begin;

-- -----------------------------------------------------------------------------
-- Test harness (temporary; disappears at the end of the session)
-- -----------------------------------------------------------------------------
create temp table test_results (n serial, name text not null);
create temp table test_state (key text primary key, value text not null);
grant all on test_results, test_state to public;
grant usage on sequence test_results_n_seq to public;

-- Act as a signed-in user (or anon when p_user is null).
create function pg_temp.login(p_user uuid)
returns void language plpgsql as $$
begin
  if p_user is null then
    perform set_config('request.jwt.claims', '{"role":"anon"}', true);
    perform set_config('role', 'anon', true);
  else
    perform set_config('request.jwt.claims',
      json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
    perform set_config('role', 'authenticated', true);
  end if;
end $$;

create function pg_temp.pass(p_name text)
returns void language plpgsql as $$
begin
  insert into test_results (name) values (p_name);
  raise notice 'PASS: %', p_name;
end $$;

create function pg_temp.ok(p_cond boolean, p_name text)
returns void language plpgsql as $$
begin
  if p_cond is distinct from true then
    raise exception 'FAIL: %', p_name;
  end if;
  perform pg_temp.pass(p_name);
end $$;

-- Passes only if p_sql raises an error. p_like optionally matches the message.
create function pg_temp.throws(p_sql text, p_name text, p_like text default null)
returns void language plpgsql as $$
declare
  v_msg text;
begin
  begin
    execute p_sql;
  exception when others then
    v_msg := sqlerrm;
  end;
  if v_msg is null then
    raise exception 'FAIL: % (expected an error, statement succeeded)', p_name;
  end if;
  if p_like is not null and v_msg not ilike p_like then
    raise exception 'FAIL: % (expected error like "%", got "%")', p_name, p_like, v_msg;
  end if;
  perform pg_temp.pass(p_name || '  [' || v_msg || ']');
end $$;

-- Runs p_sql and returns how many rows it affected.
create function pg_temp.affected(p_sql text)
returns bigint language plpgsql as $$
declare
  v_n bigint;
begin
  execute p_sql;
  get diagnostics v_n = row_count;
  return v_n;
end $$;

create function pg_temp.get(p_key text)
returns text language sql as $$ select value from test_state where key = p_key $$;

create function pg_temp.put(p_key text, p_value text)
returns void language sql as $$
  insert into test_state values (p_key, p_value)
  on conflict (key) do update set value = excluded.value
$$;

-- -----------------------------------------------------------------------------
-- Fixtures (created as the database owner, like Supabase Auth would)
-- -----------------------------------------------------------------------------
-- User A  owner of Org A          a@test.meridian
-- User B  owner of Org B          b@test.meridian
-- User V  viewer in Org A         v@test.meridian
-- User M  member in Org A         m@test.meridian
-- User D  admin in Org A          d@test.meridian
-- User C  invitee                 c@test.meridian   (verified)
-- User E  someone else            e@test.meridian   (verified)
-- User U  unverified              u@test.meridian   (email NOT confirmed)
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a@test.meridian', now(), '{"display_name":"Alice"}'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'b@test.meridian', now(), '{"display_name":"Bob"}'),
  ('cccccccc-0000-4000-8000-000000000003', 'v@test.meridian', now(), '{}'),
  ('dddddddd-0000-4000-8000-000000000004', 'm@test.meridian', now(), '{}'),
  ('eeeeeeee-0000-4000-8000-000000000005', 'd@test.meridian', now(), '{}'),
  ('ffffffff-0000-4000-8000-000000000006', 'c@test.meridian', now(), '{}'),
  ('99999999-0000-4000-8000-000000000007', 'e@test.meridian', now(), '{}'),
  ('88888888-0000-4000-8000-000000000008', 'u@test.meridian', null,  '{}');

select pg_temp.ok(
  (select count(*) from public.profiles where id in
     ('aaaaaaaa-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000002')) = 2,
  'profiles are created automatically on sign-up');

-- Org A and Org B are created through the real RPC, as their owners.
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.put('org_a', public.create_organization('Org A', 'EUR', 'Europe/Amsterdam')::text);
select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
select pg_temp.put('org_b', public.create_organization('Org B', 'USD', 'America/New_York')::text);
reset role;

select pg_temp.ok(
  (select role = 'owner' from public.organization_memberships
   where organization_id = pg_temp.get('org_a')::uuid
     and user_id = 'aaaaaaaa-0000-4000-8000-000000000001'),
  'create_organization makes the creator the owner (atomic)');

-- Add V (viewer), M (member), D (admin) to Org A directly, as setup.
insert into public.organization_memberships (organization_id, user_id, role) values
  (pg_temp.get('org_a')::uuid, 'cccccccc-0000-4000-8000-000000000003', 'viewer'),
  (pg_temp.get('org_a')::uuid, 'dddddddd-0000-4000-8000-000000000004', 'member'),
  (pg_temp.get('org_a')::uuid, 'eeeeeeee-0000-4000-8000-000000000005', 'admin');

-- One contact in each organization, created by their owners.
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
insert into public.contacts (organization_id, name, email)
values (pg_temp.get('org_a')::uuid, 'Contact of A', 'client-a@example.com');
select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
insert into public.contacts (organization_id, name, email)
values (pg_temp.get('org_b')::uuid, 'Contact of B', 'client-b@example.com');
reset role;

select pg_temp.put('contact_a', (select id::text from public.contacts where name = 'Contact of A'));
select pg_temp.put('contact_b', (select id::text from public.contacts where name = 'Contact of B'));

-- =============================================================================
-- 1–4. Reading contacts: own organization yes, other organization no
-- =============================================================================
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.ok((select count(*) from public.contacts
                   where organization_id = pg_temp.get('org_a')::uuid) = 1,
  '1. User A can read Organization A contacts');
select pg_temp.ok((select count(*) from public.contacts
                   where organization_id = pg_temp.get('org_b')::uuid) = 0,
  '3. User A cannot read Organization B contacts (filtered by org)');
select pg_temp.ok((select count(*) from public.contacts
                   where id = pg_temp.get('contact_b')::uuid) = 0,
  '3. User A cannot read an Organization B contact by its exact id');
select pg_temp.ok((select count(*) from public.contacts) = 1,
  '3. User A sees only their own organization''s contacts in an unfiltered query');
select pg_temp.ok((select count(*) from public.organizations
                   where id = pg_temp.get('org_b')::uuid) = 0,
  'User A cannot read the Organization B record');
select pg_temp.ok((select count(*) from public.organization_memberships
                   where organization_id = pg_temp.get('org_b')::uuid) = 0,
  'User A cannot list Organization B memberships');
select pg_temp.ok((select count(*) from public.get_organization_members(pg_temp.get('org_b')::uuid)) = 0,
  'get_organization_members returns nothing for an organization you are not in');

select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
select pg_temp.ok((select count(*) from public.contacts
                   where organization_id = pg_temp.get('org_b')::uuid) = 1,
  '2. User B can read Organization B contacts');
select pg_temp.ok((select count(*) from public.contacts
                   where organization_id = pg_temp.get('org_a')::uuid) = 0,
  '4. User B cannot read Organization A contacts');

-- =============================================================================
-- 5–7. Writing across tenants
-- =============================================================================
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.throws(
  format($q$insert into public.contacts (organization_id, name) values (%L, 'Injected')$q$,
         pg_temp.get('org_b')),
  '5. User A cannot create a contact under Organization B',
  '%row-level security%');

select pg_temp.ok(pg_temp.affected(
  format($q$update public.contacts set name = 'Hacked' where id = %L$q$, pg_temp.get('contact_b'))) = 0,
  '6. User A cannot update an Organization B contact (0 rows affected)');

select pg_temp.throws(
  format($q$update public.contacts set organization_id = %L where id = %L$q$,
         pg_temp.get('org_b'), pg_temp.get('contact_a')),
  '6. User A cannot move their own contact into Organization B',
  '%permission denied%');

select pg_temp.ok(pg_temp.affected(
  format($q$delete from public.contacts where id = %L$q$, pg_temp.get('contact_b'))) = 0,
  '7. User A cannot delete an Organization B contact (0 rows affected)');

select pg_temp.ok(pg_temp.affected(
  format($q$update public.organizations set name = 'Hacked' where id = %L$q$, pg_temp.get('org_b'))) = 0,
  'User A cannot update Organization B settings');

reset role;
select pg_temp.ok(
  (select name = 'Contact of B' from public.contacts where id = pg_temp.get('contact_b')::uuid),
  '6/7. Organization B contact is unchanged and still exists');
select pg_temp.ok(
  (select name = 'Org B' from public.organizations where id = pg_temp.get('org_b')::uuid),
  'Organization B record is unchanged');

-- =============================================================================
-- 8. Viewer cannot write
-- =============================================================================
select pg_temp.login('cccccccc-0000-4000-8000-000000000003');
select pg_temp.ok((select count(*) from public.contacts) = 1,
  '8. Viewer can read their organization''s contacts');
select pg_temp.throws(
  format($q$insert into public.contacts (organization_id, name) values (%L, 'Viewer write')$q$,
         pg_temp.get('org_a')),
  '8. Viewer cannot create a contact',
  '%row-level security%');
select pg_temp.ok(pg_temp.affected(
  format($q$update public.contacts set name = 'Viewer edit' where id = %L$q$, pg_temp.get('contact_a'))) = 0,
  '8. Viewer cannot update a contact');
select pg_temp.ok(pg_temp.affected(
  format($q$delete from public.contacts where id = %L$q$, pg_temp.get('contact_a'))) = 0,
  '8. Viewer cannot delete a contact');
select pg_temp.ok(pg_temp.affected(
  format($q$update public.organizations set name = 'Viewer org' where id = %L$q$, pg_temp.get('org_a'))) = 0,
  '8. Viewer cannot change organization settings');
select pg_temp.ok((select count(*) from public.audit_logs) = 0,
  '8. Viewer cannot read the audit log');

-- Member can write contacts but not settings.
select pg_temp.login('dddddddd-0000-4000-8000-000000000004');
insert into public.contacts (organization_id, name) values (pg_temp.get('org_a')::uuid, 'Member contact');
select pg_temp.pass('Member can create a contact');
select pg_temp.ok(pg_temp.affected(
  format($q$update public.organizations set name = 'Member org' where id = %L$q$, pg_temp.get('org_a'))) = 0,
  'Member cannot change organization settings');
select pg_temp.throws(
  format($q$select * from public.create_invitation(%L, 'x@test.meridian', 'viewer')$q$, pg_temp.get('org_a')),
  'Member cannot create invitations', '%insufficient permissions%');

-- Admin can work but cannot change organization settings (owner-only).
select pg_temp.login('eeeeeeee-0000-4000-8000-000000000005');
select pg_temp.ok(pg_temp.affected(
  format($q$update public.organizations set name = 'Admin org' where id = %L$q$, pg_temp.get('org_a'))) = 0,
  'Admin cannot change organization settings');

reset role;
select pg_temp.ok(
  (select name = 'Contact of A' from public.contacts where id = pg_temp.get('contact_a')::uuid),
  '8. Organization A contact is unchanged after viewer attempts');

-- =============================================================================
-- 9. Unauthenticated access
-- =============================================================================
select pg_temp.login(null);
select pg_temp.throws('select * from public.contacts', '9. Anonymous user cannot read contacts', '%permission denied%');
select pg_temp.throws('select * from public.organizations', '9. Anonymous user cannot read organizations', '%permission denied%');
select pg_temp.throws('select * from public.organization_memberships', '9. Anonymous user cannot read memberships', '%permission denied%');
select pg_temp.throws('select * from public.organization_invitations', '9. Anonymous user cannot read invitations', '%permission denied%');
select pg_temp.throws('select * from public.audit_logs', '9. Anonymous user cannot read audit logs', '%permission denied%');
select pg_temp.throws('select * from public.profiles', '9. Anonymous user cannot read profiles', '%permission denied%');
select pg_temp.throws($q$select public.create_organization('Anon org')$q$, '9. Anonymous user cannot create an organization', '%permission denied%');
select pg_temp.throws($q$select public.accept_invitation(repeat('a', 64))$q$, '9. Anonymous user cannot accept invitations', '%permission denied%');

-- A signed-in user with no memberships sees nothing.
select pg_temp.login('99999999-0000-4000-8000-000000000007');
select pg_temp.ok((select count(*) from public.contacts) = 0
              and (select count(*) from public.organizations) = 0,
  '9. Signed-in user with no membership sees no organization data');

-- =============================================================================
-- 10. No self-elevation
-- =============================================================================
select pg_temp.login('cccccccc-0000-4000-8000-000000000003');
select pg_temp.throws(
  format($q$update public.organization_memberships set role = 'owner'
            where user_id = 'cccccccc-0000-4000-8000-000000000003' and organization_id = %L$q$, pg_temp.get('org_a')),
  '10. Viewer cannot update their own membership row', '%permission denied%');
select pg_temp.throws(
  format($q$insert into public.organization_memberships (organization_id, user_id, role)
            values (%L, 'cccccccc-0000-4000-8000-000000000003', 'owner')$q$, pg_temp.get('org_b')),
  '10. User cannot insert a membership for themselves', '%permission denied%');
select pg_temp.throws(
  format($q$select public.change_member_role(
            (select id from public.organization_memberships
             where user_id = 'cccccccc-0000-4000-8000-000000000003' and organization_id = %L), 'owner')$q$,
         pg_temp.get('org_a')),
  '10. Viewer cannot change their own role via RPC', '%own role%');

select pg_temp.login('eeeeeeee-0000-4000-8000-000000000005');
select pg_temp.throws(
  format($q$select public.change_member_role(
            (select id from public.organization_memberships
             where user_id = 'eeeeeeee-0000-4000-8000-000000000005' and organization_id = %L), 'owner')$q$,
         pg_temp.get('org_a')),
  '10. Admin cannot promote themselves', '%own role%');
select pg_temp.throws(
  format($q$select public.change_member_role(
            (select id from public.organization_memberships
             where user_id = 'cccccccc-0000-4000-8000-000000000003' and organization_id = %L), 'admin')$q$,
         pg_temp.get('org_a')),
  '10. Admin cannot promote someone to admin', '%insufficient permissions%');
select pg_temp.throws(
  format($q$select public.change_member_role(
            (select id from public.organization_memberships
             where user_id = 'aaaaaaaa-0000-4000-8000-000000000001' and organization_id = %L), 'viewer')$q$,
         pg_temp.get('org_a')),
  '10. Admin cannot demote the owner', '%insufficient permissions%');
select pg_temp.throws(
  format($q$select * from public.create_invitation(%L, 'x@test.meridian', 'admin')$q$, pg_temp.get('org_a')),
  '10. Admin cannot invite another admin', '%only invite members and viewers%');
select public.change_member_role(
  (select id from public.organization_memberships
   where user_id = 'cccccccc-0000-4000-8000-000000000003' and organization_id = pg_temp.get('org_a')::uuid),
  'member');
select pg_temp.pass('Admin can change a viewer to member');

select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.throws(
  format($q$select public.change_member_role(
            (select id from public.organization_memberships
             where user_id = 'aaaaaaaa-0000-4000-8000-000000000001' and organization_id = %L), 'viewer')$q$,
         pg_temp.get('org_a')),
  '10. Owner cannot change their own role', '%own role%');
select pg_temp.throws(
  format($q$select public.remove_member(
            (select id from public.organization_memberships
             where user_id = 'aaaaaaaa-0000-4000-8000-000000000001' and organization_id = %L))$q$,
         pg_temp.get('org_a')),
  'The last owner cannot leave the organization', '%at least one owner%');
select pg_temp.throws(
  format($q$select public.change_member_role(
            (select id from public.organization_memberships
             where user_id = 'bbbbbbbb-0000-4000-8000-000000000002' and organization_id = %L), 'viewer')$q$,
         pg_temp.get('org_b')),
  'Owner of Org A cannot change roles in Org B', '%not found%');
select public.change_member_role(
  (select id from public.organization_memberships
   where user_id = 'cccccccc-0000-4000-8000-000000000003' and organization_id = pg_temp.get('org_a')::uuid),
  'viewer');
select pg_temp.pass('Owner can change another member''s role');

reset role;
select pg_temp.ok(
  (select role = 'viewer' from public.organization_memberships
   where user_id = 'cccccccc-0000-4000-8000-000000000003' and organization_id = pg_temp.get('org_a')::uuid),
  '10. Viewer is still a viewer after elevation attempts');
select pg_temp.ok(
  (select count(*) = 0 from public.organization_memberships
   where user_id = 'cccccccc-0000-4000-8000-000000000003' and organization_id = pg_temp.get('org_b')::uuid),
  '10. Viewer did not gain a membership in Org B');

-- =============================================================================
-- Invitations (11–13 and related)
-- =============================================================================
select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
select pg_temp.throws(
  format($q$select * from public.create_invitation(%L, 'x@test.meridian', 'member')$q$, pg_temp.get('org_a')),
  'Owner of Org B cannot create invitations for Org A', '%insufficient permissions%');

select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.throws(
  format($q$select * from public.create_invitation(%L, 'x@test.meridian', 'owner')$q$, pg_temp.get('org_a')),
  'Invitations cannot grant ownership', '%ownership%');

-- Invitation for C (verified) to Org A as member.
select pg_temp.put('token_c', (select token from public.create_invitation(pg_temp.get('org_a')::uuid, 'C@Test.Meridian', 'member')));
-- Invitation that we will expire.
select pg_temp.put('token_expired', (select token from public.create_invitation(pg_temp.get('org_a')::uuid, 'e@test.meridian', 'member')));
-- Invitation for the unverified user U.
select pg_temp.put('token_u', (select token from public.create_invitation(pg_temp.get('org_a')::uuid, 'u@test.meridian', 'viewer')));

select pg_temp.ok(pg_temp.get('token_c') ~ '^[0-9a-f]{64}$',
  'Invitation tokens are 256-bit random values (64 hex characters)');
select pg_temp.throws('select token_hash from public.organization_invitations',
  'Even the owner cannot read invitation token hashes', '%permission denied%');
select pg_temp.ok((select count(*) from public.organization_invitations) = 3,
  'Owner can list their organization''s invitations');

reset role;
select pg_temp.ok(
  (select count(*) from public.organization_invitations
   where token_hash = convert_to(pg_temp.get('token_c'), 'UTF8')) = 0
  and (select count(*) from public.organization_invitations
       where token_hash = extensions.digest(convert_to(pg_temp.get('token_c'), 'UTF8'), 'sha256')) = 1,
  'Only the SHA-256 hash of the token is stored, never the token');
select pg_temp.ok(
  not exists (select 1 from public.audit_logs where metadata::text ilike '%' || pg_temp.get('token_c') || '%'
                                              or metadata::text ilike '%@test.meridian%'),
  'Audit metadata contains no tokens or invitee emails');

select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
select pg_temp.ok((select count(*) from public.organization_invitations) = 0,
  'Owner of Org B cannot see Org A invitations');

-- 11. Expired invitation
reset role;
update public.organization_invitations set expires_at = now() - interval '1 minute'
where invited_email = 'e@test.meridian';
select pg_temp.login('99999999-0000-4000-8000-000000000007');
select pg_temp.throws(format($q$select public.accept_invitation(%L)$q$, pg_temp.get('token_expired')),
  '11. An expired invitation cannot be accepted', '%expired%');

-- 13. Different verified email
select pg_temp.throws(format($q$select public.accept_invitation(%L)$q$, pg_temp.get('token_c')),
  '13. An invitation cannot be accepted by a different verified email', '%different email%');

-- Unverified email cannot accept, even its own invitation.
select pg_temp.login('88888888-0000-4000-8000-000000000008');
select pg_temp.throws(format($q$select public.accept_invitation(%L)$q$, pg_temp.get('token_u')),
  '13. An unverified email cannot accept an invitation', '%verify your email%');

-- Bogus token
select pg_temp.login('ffffffff-0000-4000-8000-000000000006');
select pg_temp.throws(format($q$select public.accept_invitation(%L)$q$, repeat('0', 64)),
  'A made-up token is rejected', '%invalid invitation%');

-- Correct user accepts.
select pg_temp.ok(
  (select status = 'pending' and email_matches from public.get_invitation(pg_temp.get('token_c'))),
  'Invitee can preview a pending invitation addressed to them');
select pg_temp.ok(public.accept_invitation(pg_temp.get('token_c')) = pg_temp.get('org_a')::uuid,
  'The invited, verified user can accept the invitation');
select pg_temp.ok(
  (select role = 'member' from public.organization_memberships
   where user_id = 'ffffffff-0000-4000-8000-000000000006'),
  'Accepting creates a membership with the invited role');
select pg_temp.ok((select count(*) from public.contacts
                   where organization_id = pg_temp.get('org_a')::uuid) >= 1,
  'New member can now read Organization A contacts');
select pg_temp.ok((select count(*) from public.organizations) = 1,
  'New member can see Org A but nothing else');

-- 12. Accepting twice
select pg_temp.throws(format($q$select public.accept_invitation(%L)$q$, pg_temp.get('token_c')),
  '12. An invitation cannot be accepted twice', '%already been used%');

-- Someone else cannot reuse the used token either.
select pg_temp.login('99999999-0000-4000-8000-000000000007');
select pg_temp.throws(format($q$select public.accept_invitation(%L)$q$, pg_temp.get('token_c')),
  '12. A used invitation cannot be reused by anyone else', '%already been used%');

-- Revoked invitations cannot be accepted.
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.put('token_r', (select token from public.create_invitation(pg_temp.get('org_a')::uuid, 'b@test.meridian', 'viewer')));
select public.revoke_invitation((select id from public.organization_invitations
                                 where invited_email = 'b@test.meridian' and revoked_at is null));
select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
select pg_temp.throws(format($q$select public.accept_invitation(%L)$q$, pg_temp.get('token_r')),
  'A revoked invitation cannot be accepted', '%revoked%');

-- =============================================================================
-- Audit log integrity
-- =============================================================================
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.ok((select count(*) from public.audit_logs) > 0,
  'Owner can read their organization''s audit log');
select pg_temp.ok((select count(*) from public.audit_logs
                   where organization_id = pg_temp.get('org_b')::uuid) = 0,
  'Owner of Org A cannot read Org B''s audit log');
select pg_temp.throws(
  format($q$insert into public.audit_logs (organization_id, action, entity_type) values (%L, 'fake.entry', 'x')$q$,
         pg_temp.get('org_a')),
  'Users cannot write audit log entries', '%permission denied%');
select pg_temp.throws('update public.audit_logs set action = ''tampered.entry''',
  'Users cannot edit audit log entries', '%permission denied%');
select pg_temp.throws('delete from public.audit_logs',
  'Users cannot delete audit log entries', '%permission denied%');

-- Private helper functions are not callable as RPCs on arbitrary orgs.
select pg_temp.throws(
  format($q$select private.write_audit(%L, 'fake.entry', 'x', null)$q$, pg_temp.get('org_b')),
  'Users cannot call the internal audit writer', '%permission denied%');

-- =============================================================================
-- Summary
-- =============================================================================
reset role;
select format('ALL SECURITY TESTS PASSED (%s assertions)', count(*)) as result from test_results;

rollback;
