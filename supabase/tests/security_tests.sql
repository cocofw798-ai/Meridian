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

-- Org A is on Team so it can have several people (Free and Pro are tested
-- under "Plans" at the end).
insert into public.organization_billing (organization_id, plan, status, current_period_end)
values (pg_temp.get('org_a')::uuid, 'team', 'active', now() + interval '20 days');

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
-- M1: leads, notes and the public inquiry form
-- =============================================================================
-- Owners of each org create a manual lead.
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
insert into public.leads (organization_id, name, email, source)
values (pg_temp.get('org_a')::uuid, 'Lead of A', 'lead-a@example.com', 'manual');
select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
insert into public.leads (organization_id, name, email, source)
values (pg_temp.get('org_b')::uuid, 'Lead of B', 'lead-b@example.com', 'manual');
reset role;
select pg_temp.put('lead_a', (select id::text from public.leads where name = 'Lead of A'));
select pg_temp.put('lead_b', (select id::text from public.leads where name = 'Lead of B'));

select pg_temp.ok(
  (select created_by = 'aaaaaaaa-0000-4000-8000-000000000001' from public.leads where id = pg_temp.get('lead_a')::uuid),
  'M1. created_by is set by the database to the real author');

-- Tenant isolation
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.ok((select count(*) from public.leads) = 1, 'M1. User A sees only Organization A leads');
select pg_temp.ok((select count(*) from public.leads where id = pg_temp.get('lead_b')::uuid) = 0,
  'M1. User A cannot read an Organization B lead by id');
select pg_temp.throws(
  format($q$insert into public.leads (organization_id, name, source) values (%L, 'x', 'manual')$q$, pg_temp.get('org_b')),
  'M1. User A cannot create a lead in Organization B', '%row-level security%');
select pg_temp.ok(pg_temp.affected(
  format($q$update public.leads set status = 'lost' where id = %L$q$, pg_temp.get('lead_b'))) = 0,
  'M1. User A cannot change an Organization B lead');
select pg_temp.ok(pg_temp.affected(
  format($q$delete from public.leads where id = %L$q$, pg_temp.get('lead_b'))) = 0,
  'M1. User A cannot delete an Organization B lead');
select pg_temp.throws(
  format($q$update public.leads set organization_id = %L where id = %L$q$, pg_temp.get('org_b'), pg_temp.get('lead_a')),
  'M1. A lead cannot be moved to another organization', '%permission denied%');
select pg_temp.throws(
  format($q$update public.leads set contact_id = %L where id = %L$q$, pg_temp.get('contact_b'), pg_temp.get('lead_a')),
  'M1. contact_id cannot be set directly', '%permission denied%');
select pg_temp.throws(
  format($q$insert into public.leads (organization_id, name, source) values (%L, 'Fake form lead', 'form')$q$, pg_temp.get('org_a')),
  'M1. Users cannot fake form submissions', '%row-level security%');
select pg_temp.throws(
  format($q$insert into public.lead_notes (organization_id, lead_id, body) values (%L, %L, 'x')$q$,
         pg_temp.get('org_a'), pg_temp.get('lead_b')),
  'M1. A note cannot attach Org A to an Org B lead', '%violates foreign key%');
select pg_temp.throws(
  format($q$insert into public.lead_notes (organization_id, lead_id, body) values (%L, %L, 'x')$q$,
         pg_temp.get('org_b'), pg_temp.get('lead_b')),
  'M1. User A cannot add a note to an Organization B lead', '%row-level security%');

-- Notes
insert into public.lead_notes (organization_id, lead_id, body)
values (pg_temp.get('org_a')::uuid, pg_temp.get('lead_a')::uuid, 'Owner note');
select pg_temp.pass('M1. Owner can add a note');
select pg_temp.throws('update public.lead_notes set body = ''edited''',
  'M1. Notes cannot be edited (append-only)', '%permission denied%');

select pg_temp.login('dddddddd-0000-4000-8000-000000000004');
insert into public.lead_notes (organization_id, lead_id, body)
values (pg_temp.get('org_a')::uuid, pg_temp.get('lead_a')::uuid, 'Member note');
select pg_temp.pass('M1. Member can add a note');
select pg_temp.ok(pg_temp.affected('delete from public.lead_notes where body = ''Owner note''') = 0,
  'M1. Member cannot delete someone else''s note');
select pg_temp.ok(pg_temp.affected('delete from public.lead_notes where body = ''Member note''') = 1,
  'M1. Member can delete their own note');
select pg_temp.ok(pg_temp.affected(
  format($q$update public.leads set status = 'contacted' where id = %L$q$, pg_temp.get('lead_a'))) = 1,
  'M1. Member can change a lead''s status');
select pg_temp.ok(pg_temp.affected(
  format($q$delete from public.leads where id = %L$q$, pg_temp.get('lead_a'))) = 0,
  'M1. Member cannot delete leads (owners/admins only)');
select pg_temp.throws(
  format($q$select public.configure_inquiry_form(%L, true)$q$, pg_temp.get('org_a')),
  'M1. Member cannot configure the inquiry form', '%insufficient permissions%');

-- Viewer
select pg_temp.login('cccccccc-0000-4000-8000-000000000003');
select pg_temp.ok((select count(*) from public.leads) = 1, 'M1. Viewer can read leads');
select pg_temp.ok(pg_temp.affected(
  format($q$update public.leads set status = 'lost' where id = %L$q$, pg_temp.get('lead_a'))) = 0,
  'M1. Viewer cannot change lead status');
select pg_temp.throws(
  format($q$insert into public.lead_notes (organization_id, lead_id, body) values (%L, %L, 'x')$q$,
         pg_temp.get('org_a'), pg_temp.get('lead_a')),
  'M1. Viewer cannot add notes', '%row-level security%');
select pg_temp.throws(
  format($q$select public.convert_lead_to_contact(%L)$q$, pg_temp.get('lead_a')),
  'M1. Viewer cannot convert a lead to a customer', '%insufficient permissions%');

-- Conversion
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.throws(
  format($q$select public.convert_lead_to_contact(%L)$q$, pg_temp.get('lead_b')),
  'M1. User A cannot convert an Organization B lead', '%lead not found%');
select pg_temp.put('converted', public.convert_lead_to_contact(pg_temp.get('lead_a')::uuid)::text);
select pg_temp.ok(
  (select l.status = 'won' and l.contact_id = pg_temp.get('converted')::uuid and c.organization_id = pg_temp.get('org_a')::uuid
   from public.leads l join public.contacts c on c.id = l.contact_id
   where l.id = pg_temp.get('lead_a')::uuid),
  'M1. Converting creates a customer in the same organization, links it and marks the lead won');
select pg_temp.ok(public.convert_lead_to_contact(pg_temp.get('lead_a')::uuid) = pg_temp.get('converted')::uuid,
  'M1. Converting twice returns the same customer (no duplicates)');

-- Public inquiry form
select pg_temp.put('form_key', public.configure_inquiry_form(pg_temp.get('org_a')::uuid, true));
select pg_temp.ok(pg_temp.get('form_key') ~ '^[0-9a-f]{32}$', 'M1. Owner can enable the inquiry form (128-bit random key)');
select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
select pg_temp.ok((select count(*) from public.inquiry_forms) = 0, 'M1. Owner of Org B cannot see Org A''s form');
select pg_temp.throws(
  format($q$select public.configure_inquiry_form(%L, false, true)$q$, pg_temp.get('org_a')),
  'M1. Owner of Org B cannot change Org A''s form', '%insufficient permissions%');

select pg_temp.login(null);
select pg_temp.ok((select organization_name from public.get_inquiry_form(pg_temp.get('form_key'))) = 'Org A',
  'M1. Anonymous visitor can open an enabled form');
select public.submit_inquiry(pg_temp.get('form_key'), 'Visitor', 'visitor@example.com', '', '', 'Please quote me');
select pg_temp.pass('M1. Anonymous visitor can submit an inquiry');
select pg_temp.throws('select * from public.leads', 'M1. Anonymous visitor cannot read leads', '%permission denied%');
select pg_temp.throws('select * from public.inquiry_forms', 'M1. Anonymous visitor cannot list forms', '%permission denied%');
select pg_temp.throws(
  format($q$select public.convert_lead_to_contact(%L)$q$, pg_temp.get('lead_a')),
  'M1. Anonymous visitor cannot convert leads', '%permission denied%');
select pg_temp.throws(
  format($q$select public.configure_inquiry_form(%L, true)$q$, pg_temp.get('org_a')),
  'M1. Anonymous visitor cannot configure forms', '%permission denied%');
select pg_temp.throws($q$select public.submit_inquiry(repeat('0', 32), 'x', 'x@example.com', '', '', '')$q$,
  'M1. Submitting to an unknown form fails', '%form not found%');
select pg_temp.throws(format($q$select public.submit_inquiry(%L, 'x', '', '', '', '')$q$, pg_temp.get('form_key')),
  'M1. A submission needs an email or phone', '%email address or phone%');
select pg_temp.throws(format($q$select public.submit_inquiry(%L, '', 'x@example.com', '', '', '')$q$, pg_temp.get('form_key')),
  'M1. A submission needs a name', '%check constraint%');

reset role;
select pg_temp.ok(
  (select source = 'form' and status = 'new' and created_by is null and organization_id = pg_temp.get('org_a')::uuid
   from public.leads where name = 'Visitor'),
  'M1. A submitted inquiry lands in the right organization as a new form lead');
select pg_temp.ok(
  not exists (select 1 from public.audit_logs where metadata::text ilike '%visitor%'),
  'M1. Audit log does not store the visitor''s details');

-- Rate limit: 30 per form per hour.
insert into public.leads (organization_id, name, email, source)
select pg_temp.get('org_a')::uuid, 'Spam ' || g, 'spam@example.com', 'form' from generate_series(1, 29) g;
select pg_temp.login(null);
select pg_temp.throws(format($q$select public.submit_inquiry(%L, 'One more', 'x@example.com', '', '', '')$q$, pg_temp.get('form_key')),
  'M1. A form is rate-limited to 30 submissions per hour', '%too many submissions%');

-- Disabled form
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.put('old_key', pg_temp.get('form_key'));
select pg_temp.put('form_key', public.configure_inquiry_form(pg_temp.get('org_a')::uuid, true, true));
select pg_temp.ok(pg_temp.get('form_key') <> pg_temp.get('old_key'), 'M1. Regenerating gives a new link');
select public.configure_inquiry_form(pg_temp.get('org_a')::uuid, false);
select pg_temp.login(null);
select pg_temp.ok((select count(*) from public.get_inquiry_form(pg_temp.get('form_key'))) = 0,
  'M1. A disabled form cannot be opened');
select pg_temp.ok((select count(*) from public.get_inquiry_form(pg_temp.get('old_key'))) = 0,
  'M1. The old link stops working after regenerating');

-- =============================================================================
-- Regression: editing details must work and be audited by field name
-- =============================================================================
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.ok(pg_temp.affected(
  format($q$update public.contacts set name = 'Renamed', phone = '+31 6 1234' where id = %L$q$, pg_temp.get('contact_a'))) = 1,
  'Fix. A customer''s details can be edited');
select pg_temp.ok(pg_temp.affected(
  format($q$update public.leads set company = 'Acme', message = 'Updated' where id = %L$q$, pg_temp.get('lead_a'))) = 1,
  'Fix. A lead''s details can be edited');
select pg_temp.ok(pg_temp.affected(
  format($q$update public.organizations set name = 'Org A', timezone = 'Europe/Amsterdam' where id = %L$q$, pg_temp.get('org_a'))) = 1,
  'Fix. Organization settings can be edited');
reset role;
select pg_temp.ok(
  exists (select 1 from public.audit_logs where action = 'contact.updated' and metadata->'fields' = '["name", "phone"]'::jsonb)
  and exists (select 1 from public.audit_logs where action = 'lead.updated' and metadata->'fields' = '["company", "message"]'::jsonb)
  and not exists (select 1 from public.audit_logs where metadata::text ilike '%Renamed%' or metadata::text ilike '%Acme%'),
  'Fix. Edits are audited by field name, without the new values');

-- =============================================================================
-- M2: quotes, lines and the public quote link
-- =============================================================================
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.put('visitor_lead', (select id::text from public.leads where name = 'Visitor'));
insert into public.quotes (organization_id, title, customer_name, lead_id)
values (pg_temp.get('org_a')::uuid, 'Kitchen', 'Visitor', pg_temp.get('visitor_lead')::uuid);
insert into public.quotes (organization_id, title, customer_name)
values (pg_temp.get('org_a')::uuid, 'Second', 'Someone');
select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
insert into public.quotes (organization_id, title, customer_name)
values (pg_temp.get('org_b')::uuid, 'Quote of B', 'B customer');
reset role;
select pg_temp.put('quote_a', (select id::text from public.quotes where title = 'Kitchen'));
select pg_temp.put('quote_b', (select id::text from public.quotes where title = 'Quote of B'));
select pg_temp.put('quote_a_key', (select public_key from public.quotes where title = 'Kitchen'));
select pg_temp.put('quote_b_key', (select public_key from public.quotes where title = 'Quote of B'));

select pg_temp.ok(
  (select array_agg(number order by number) = array[1, 2] from public.quotes where organization_id = pg_temp.get('org_a')::uuid)
  and (select number = 1 from public.quotes where id = pg_temp.get('quote_b')::uuid),
  'M2. Quotes are numbered 1, 2, 3… per organization');
select pg_temp.ok(
  (select q.currency_code = o.currency_code and q.created_by = 'aaaaaaaa-0000-4000-8000-000000000001' and q.status = 'draft'
     and q.public_key ~ '^[0-9a-f]{32}$'
   from public.quotes q join public.organizations o on o.id = q.organization_id
   where q.id = pg_temp.get('quote_a')::uuid),
  'M2. Number, currency, author, status and public key are set by the database');

-- Tenant isolation
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.ok((select count(*) from public.quotes) = 2, 'M2. User A sees only Organization A quotes');
select pg_temp.throws(
  format($q$insert into public.quotes (organization_id, title, customer_name) values (%L, 'x', 'x')$q$, pg_temp.get('org_b')),
  'M2. User A cannot create a quote in Organization B', '%row-level security%');
select pg_temp.throws(
  format($q$insert into public.quotes (organization_id, title, customer_name, lead_id) values (%L, 'x', 'x', %L)$q$,
         pg_temp.get('org_a'), pg_temp.get('lead_b')),
  'M2. A quote cannot link to another organization''s lead', '%violates foreign key%');
select pg_temp.throws(
  format($q$insert into public.quotes (organization_id, title, customer_name, contact_id) values (%L, 'x', 'x', %L)$q$,
         pg_temp.get('org_a'), pg_temp.get('contact_b')),
  'M2. A quote cannot link to another organization''s customer', '%violates foreign key%');
select pg_temp.ok(pg_temp.affected(
  format($q$update public.quotes set title = 'hacked' where id = %L$q$, pg_temp.get('quote_b'))) = 0,
  'M2. User A cannot change an Organization B quote');
select pg_temp.ok(pg_temp.affected(
  format($q$delete from public.quotes where id = %L$q$, pg_temp.get('quote_b'))) = 0,
  'M2. User A cannot delete an Organization B quote');
select pg_temp.throws(
  format($q$insert into public.quote_items (organization_id, quote_id, description, unit_price_minor) values (%L, %L, 'x', 1)$q$,
         pg_temp.get('org_a'), pg_temp.get('quote_b')),
  'M2. A line cannot attach Org A to an Org B quote', '%violates foreign key%');
select pg_temp.throws(
  format($q$insert into public.quote_items (organization_id, quote_id, description, unit_price_minor) values (%L, %L, 'x', 1)$q$,
         pg_temp.get('org_b'), pg_temp.get('quote_b')),
  'M2. User A cannot add lines to an Organization B quote', '%row-level security%');
select pg_temp.throws(
  format($q$update public.quotes set total_minor = 1 where id = %L$q$, pg_temp.get('quote_a')),
  'M2. Totals cannot be set by clients', '%permission denied%');
select pg_temp.throws(
  format($q$update public.quotes set public_key = repeat('0', 32) where id = %L$q$, pg_temp.get('quote_a')),
  'M2. The public key cannot be set by clients', '%permission denied%');
select pg_temp.throws(
  format($q$update public.quotes set organization_id = %L where id = %L$q$, pg_temp.get('org_b'), pg_temp.get('quote_a')),
  'M2. A quote cannot be moved to another organization', '%permission denied%');

-- Sending needs lines
select pg_temp.throws(
  format($q$update public.quotes set status = 'sent' where id = %L$q$, pg_temp.get('quote_a')),
  'M2. An empty quote cannot be sent', '%at least one line%');

-- Lines and totals (integer minor units)
insert into public.quote_items (organization_id, quote_id, position, description, quantity, unit_price_minor, tax_rate_bp)
values (pg_temp.get('org_a')::uuid, pg_temp.get('quote_a')::uuid, 0, 'Labour', 2.5, 4000, 2100),
       (pg_temp.get('org_a')::uuid, pg_temp.get('quote_a')::uuid, 1, 'Materials', 1, 3333, 900);
select pg_temp.ok(
  (select subtotal_minor = 13333 and tax_minor = 2100 + 300 and total_minor = 15733
   from public.quotes where id = pg_temp.get('quote_a')::uuid),
  'M2. Totals are computed by the database from the lines, in cents');
select pg_temp.throws(
  format($q$insert into public.quote_items (organization_id, quote_id, description, unit_price_minor) values (%L, %L, 'x', -1)$q$,
         pg_temp.get('org_a'), pg_temp.get('quote_a')),
  'M2. Negative prices are rejected', '%check constraint%');
select pg_temp.throws(
  format($q$insert into public.quote_items (organization_id, quote_id, description, unit_price_minor, tax_rate_bp) values (%L, %L, 'x', 1, 10001)$q$,
         pg_temp.get('org_a'), pg_temp.get('quote_a')),
  'M2. Tax rates above 100% are rejected', '%check constraint%');
update public.quote_items set quantity = 3 where description = 'Labour';
select pg_temp.ok((select total_minor = 3333 + 300 + 12000 + 2520 from public.quotes where id = pg_temp.get('quote_a')::uuid),
  'M2. Totals follow line changes');

-- Viewer and member
select pg_temp.login('cccccccc-0000-4000-8000-000000000003');
select pg_temp.ok((select count(*) from public.quote_items) = 2, 'M2. Viewer can read quotes and lines');
select pg_temp.ok(pg_temp.affected(
  format($q$update public.quotes set title = 'x' where id = %L$q$, pg_temp.get('quote_a'))) = 0,
  'M2. Viewer cannot change quotes');
select pg_temp.throws(
  format($q$insert into public.quote_items (organization_id, quote_id, description, unit_price_minor) values (%L, %L, 'x', 1)$q$,
         pg_temp.get('org_a'), pg_temp.get('quote_a')),
  'M2. Viewer cannot add lines', '%row-level security%');
select pg_temp.login('dddddddd-0000-4000-8000-000000000004');
select pg_temp.ok(pg_temp.affected(
  format($q$update public.quotes set notes = 'Thanks!' where id = %L$q$, pg_temp.get('quote_a'))) = 1,
  'M2. Member can edit a draft quote');

-- Drafts are private
select pg_temp.login(null);
select pg_temp.ok(public.get_public_quote(pg_temp.get('quote_a_key')) is null, 'M2. A draft cannot be opened by its link');
select pg_temp.throws(format($q$select public.respond_to_quote(%L, true)$q$, pg_temp.get('quote_a_key')),
  'M2. A draft cannot be accepted', '%quote not found%');

-- Send: lead moves to "quoted", the quote locks
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
update public.quotes set status = 'sent' where id = pg_temp.get('quote_a')::uuid;
select pg_temp.ok((select sent_at is not null from public.quotes where id = pg_temp.get('quote_a')::uuid),
  'M2. Owner can send a quote');
select pg_temp.ok((select status = 'quoted' from public.leads where id = pg_temp.get('visitor_lead')::uuid),
  'M2. Sending a quote moves its lead to "quoted"');
select pg_temp.throws(
  format($q$update public.quotes set title = 'changed' where id = %L$q$, pg_temp.get('quote_a')),
  'M2. A sent quote cannot be edited', '%quote is locked%');
select pg_temp.throws('update public.quote_items set unit_price_minor = 1',
  'M2. Lines of a sent quote cannot be changed', '%quote is locked%');
select pg_temp.login('dddddddd-0000-4000-8000-000000000004');
select pg_temp.ok(pg_temp.affected(
  format($q$delete from public.quotes where id = %L$q$, pg_temp.get('quote_a'))) = 0,
  'M2. Member cannot delete a sent quote');

-- Public link
select pg_temp.login(null);
select pg_temp.ok(
  (select (q->>'total_minor')::bigint = 18153 and q->>'organization_name' = 'Org A'
          and jsonb_array_length(q->'items') = 2 and q->'items'->0->>'description' = 'Labour'
   from (select public.get_public_quote(pg_temp.get('quote_a_key')) q) s),
  'M2. Anonymous customer can open a sent quote with its lines');
select pg_temp.ok(not (public.get_public_quote(pg_temp.get('quote_a_key')) ? 'public_key')
  and not (public.get_public_quote(pg_temp.get('quote_a_key')) ? 'organization_id'),
  'M2. The public quote does not reveal internal ids or keys');
select pg_temp.ok(public.get_public_quote(repeat('0', 32)) is null, 'M2. An unknown key shows nothing');
select pg_temp.throws('select * from public.quotes', 'M2. Anonymous visitor cannot read quotes', '%permission denied%');
select pg_temp.throws('select * from public.quote_items', 'M2. Anonymous visitor cannot read lines', '%permission denied%');
select pg_temp.throws(format($q$select public.quote_summary(%L)$q$, pg_temp.get('org_a')),
  'M2. Anonymous visitor cannot read quote totals', '%permission denied%');
select pg_temp.ok(public.respond_to_quote(pg_temp.get('quote_a_key'), true) = 'accepted',
  'M2. Customer can accept a sent quote');
select pg_temp.throws(format($q$select public.respond_to_quote(%L, false)$q$, pg_temp.get('quote_a_key')),
  'M2. A quote can only be answered once', '%already been answered%');
reset role;
select pg_temp.ok((select status = 'won' from public.leads where id = pg_temp.get('visitor_lead')::uuid),
  'M2. Acceptance moves the lead to "won"');
select pg_temp.ok(
  exists (select 1 from public.audit_logs where action = 'quote.status_changed' and actor_id is null
          and entity_id = pg_temp.get('quote_a')::uuid and metadata->>'to' = 'accepted')
  and not exists (select 1 from public.audit_logs where action like 'quote.%' and metadata::text ilike '%visitor%'),
  'M2. Acceptance is audited without customer details');

-- Expiry
update public.quotes set valid_until = current_date - 2 where id = pg_temp.get('quote_b')::uuid;
insert into public.quote_items (organization_id, quote_id, description, unit_price_minor)
values (pg_temp.get('org_b')::uuid, pg_temp.get('quote_b')::uuid, 'Work', 100);
update public.quotes set status = 'sent' where id = pg_temp.get('quote_b')::uuid;
select pg_temp.login(null);
select pg_temp.throws(format($q$select public.respond_to_quote(%L, true)$q$, pg_temp.get('quote_b_key')),
  'M2. An expired quote cannot be accepted', '%expired%');

-- Summary numbers respect tenants
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.ok(
  (select won_month_total_minor = 18153 and won_month_count = 1 and open_count = 0 and draft_count = 1
   from public.quote_summary(pg_temp.get('org_a')::uuid)),
  'M2. Dashboard totals add up the organization''s quotes');
select pg_temp.ok((select count(*) from public.quote_summary(pg_temp.get('org_b')::uuid)) = 0,
  'M2. User A cannot read Organization B totals');

-- Deleting
select pg_temp.login('eeeeeeee-0000-4000-8000-000000000005');
select pg_temp.ok(pg_temp.affected(
  format($q$delete from public.quotes where id = %L$q$, pg_temp.get('quote_a'))) = 1,
  'M2. Admin can delete an answered quote (lines go with it)');
reset role;
select pg_temp.ok((select count(*) from public.quote_items where quote_id = pg_temp.get('quote_a')::uuid) = 0,
  'M2. Deleting a quote deletes its lines');

-- =============================================================================
-- M3: invoices, gapless numbering and the public invoice link
-- =============================================================================
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
update public.organizations set payment_details = 'IBAN NL00 TEST 0000 0000 00', payment_terms_days = 14
where id = pg_temp.get('org_a')::uuid;
select pg_temp.pass('M3. Owner can set payment details');
select pg_temp.login('dddddddd-0000-4000-8000-000000000004');
select pg_temp.ok(pg_temp.affected(
  format($q$update public.organizations set payment_details = 'IBAN of a thief' where id = %L$q$, pg_temp.get('org_a'))) = 0,
  'M3. A member cannot change payment details');

select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
insert into public.invoices (organization_id, title, customer_name) values (pg_temp.get('org_a')::uuid, 'Inv one', 'Cust');
insert into public.invoices (organization_id, title, customer_name) values (pg_temp.get('org_a')::uuid, 'Inv two', 'Cust');
insert into public.invoices (organization_id, title, customer_name) values (pg_temp.get('org_a')::uuid, 'Inv scrap', 'Cust');
select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
insert into public.invoices (organization_id, title, customer_name) values (pg_temp.get('org_b')::uuid, 'Inv of B', 'B cust');
reset role;
select pg_temp.put('inv1', (select id::text from public.invoices where title = 'Inv one'));
select pg_temp.put('inv2', (select id::text from public.invoices where title = 'Inv two'));
select pg_temp.put('inv_scrap', (select id::text from public.invoices where title = 'Inv scrap'));
select pg_temp.put('inv_b', (select id::text from public.invoices where title = 'Inv of B'));
select pg_temp.put('inv1_key', (select public_key from public.invoices where title = 'Inv one'));

select pg_temp.ok((select bool_and(number is null and status = 'draft' and issue_date is null) from public.invoices),
  'M3. Draft invoices have no number yet');

-- Tenant isolation
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.ok((select count(*) from public.invoices) = 3, 'M3. User A sees only Organization A invoices');
select pg_temp.throws(
  format($q$insert into public.invoices (organization_id, title, customer_name) values (%L, 'x', 'x')$q$, pg_temp.get('org_b')),
  'M3. User A cannot create an invoice in Organization B', '%row-level security%');
select pg_temp.throws(
  format($q$insert into public.invoice_items (organization_id, invoice_id, description, unit_price_minor) values (%L, %L, 'x', 1)$q$,
         pg_temp.get('org_a'), pg_temp.get('inv_b')),
  'M3. A line cannot attach Org A to an Org B invoice', '%violates foreign key%');
select pg_temp.ok(pg_temp.affected(
  format($q$update public.invoices set status = 'paid' where id = %L$q$, pg_temp.get('inv_b'))) = 0,
  'M3. User A cannot change an Organization B invoice');
select pg_temp.throws(
  format($q$update public.invoices set number = 99 where id = %L$q$, pg_temp.get('inv1')),
  'M3. Invoice numbers cannot be set by clients', '%permission denied%');
select pg_temp.throws(
  format($q$update public.invoices set total_minor = 1 where id = %L$q$, pg_temp.get('inv1')),
  'M3. Invoice totals cannot be set by clients', '%permission denied%');
select pg_temp.throws(
  format($q$update public.invoices set status = 'sent' where id = %L$q$, pg_temp.get('inv1')),
  'M3. An empty invoice cannot be sent', '%at least one line%');
select pg_temp.throws(
  format($q$update public.invoices set status = 'paid' where id = %L$q$, pg_temp.get('inv1')),
  'M3. A draft cannot be marked paid', '%send the invoice first%');

-- Lines, then send in order 2, 1: numbers follow sending order
insert into public.invoice_items (organization_id, invoice_id, description, quantity, unit_price_minor, tax_rate_bp)
values (pg_temp.get('org_a')::uuid, pg_temp.get('inv1')::uuid, 'Work', 2, 5000, 2100),
       (pg_temp.get('org_a')::uuid, pg_temp.get('inv2')::uuid, 'Work', 1, 100, 0);
select pg_temp.ok((select total_minor = 12100 from public.invoices where id = pg_temp.get('inv1')::uuid),
  'M3. Invoice totals are computed from the lines');
update public.invoices set status = 'sent' where id = pg_temp.get('inv2')::uuid;
update public.invoices set status = 'sent' where id = pg_temp.get('inv1')::uuid;
select pg_temp.ok(
  (select number = 1 from public.invoices where id = pg_temp.get('inv2')::uuid)
  and (select number = 2 and issue_date is not null and due_date = issue_date + 14 from public.invoices where id = pg_temp.get('inv1')::uuid),
  'M3. Numbers are assigned in sending order, with the due date from payment terms');
select pg_temp.ok(pg_temp.affected(
  format($q$delete from public.invoices where id = %L$q$, pg_temp.get('inv_scrap'))) = 1,
  'M3. An unsent draft can be deleted (it never had a number)');
select pg_temp.ok(pg_temp.affected(
  format($q$delete from public.invoices where id = %L$q$, pg_temp.get('inv1'))) = 0,
  'M3. A sent invoice cannot be deleted, even by the owner');
select pg_temp.throws(
  format($q$update public.invoices set notes = 'changed' where id = %L$q$, pg_temp.get('inv1')),
  'M3. A sent invoice cannot be edited', '%invoice is locked%');
select pg_temp.throws('update public.invoice_items set unit_price_minor = 1',
  'M3. Lines of a sent invoice cannot be changed', '%invoice is locked%');

-- Back to draft keeps the number; still not deletable
update public.invoices set status = 'draft' where id = pg_temp.get('inv1')::uuid;
select pg_temp.ok((select number = 2 from public.invoices where id = pg_temp.get('inv1')::uuid),
  'M3. Moving back to draft keeps the invoice number');
select pg_temp.ok(pg_temp.affected(
  format($q$delete from public.invoices where id = %L$q$, pg_temp.get('inv1'))) = 0,
  'M3. A draft that was already numbered cannot be deleted');
update public.invoices set status = 'sent' where id = pg_temp.get('inv1')::uuid;
select pg_temp.ok((select number = 2 from public.invoices where id = pg_temp.get('inv1')::uuid),
  'M3. Re-sending does not change the number');

-- Viewer / member
select pg_temp.login('cccccccc-0000-4000-8000-000000000003');
select pg_temp.ok((select count(*) from public.invoices) = 2, 'M3. Viewer can read invoices');
select pg_temp.ok(pg_temp.affected(
  format($q$update public.invoices set status = 'paid' where id = %L$q$, pg_temp.get('inv1'))) = 0,
  'M3. Viewer cannot mark invoices paid');
select pg_temp.login('dddddddd-0000-4000-8000-000000000004');
select pg_temp.ok(pg_temp.affected(
  format($q$update public.invoices set status = 'paid' where id = %L$q$, pg_temp.get('inv1'))) = 1,
  'M3. Member can mark an invoice paid');
select pg_temp.ok((select paid_at is not null from public.invoices where id = pg_temp.get('inv1')::uuid),
  'M3. The payment date is recorded');

-- Void is final
update public.invoices set status = 'void' where id = pg_temp.get('inv2')::uuid;
select pg_temp.throws(
  format($q$update public.invoices set status = 'sent' where id = %L$q$, pg_temp.get('inv2')),
  'M3. A void invoice cannot be changed', '%void invoice%');

-- From a quote
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
insert into public.quotes (organization_id, title, customer_name) values (pg_temp.get('org_a')::uuid, 'To invoice', 'Q cust');
select pg_temp.put('q_inv', (select id::text from public.quotes where title = 'To invoice'));
insert into public.quote_items (organization_id, quote_id, position, description, quantity, unit_price_minor, tax_rate_bp)
values (pg_temp.get('org_a')::uuid, pg_temp.get('q_inv')::uuid, 0, 'A', 1, 1000, 0),
       (pg_temp.get('org_a')::uuid, pg_temp.get('q_inv')::uuid, 1, 'B', 3, 250, 900);
select pg_temp.put('inv_q', public.create_invoice_from_quote(pg_temp.get('q_inv')::uuid)::text);
select pg_temp.ok(
  (select status = 'draft' and quote_id = pg_temp.get('q_inv')::uuid and total_minor = 1000 + 750 + 68
     and (select count(*) from public.invoice_items where invoice_id = i.id) = 2
   from public.invoices i where id = pg_temp.get('inv_q')::uuid),
  'M3. An invoice can be created from a quote, with all its lines');
select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
select pg_temp.throws(format($q$select public.create_invoice_from_quote(%L)$q$, pg_temp.get('q_inv')),
  'M3. User B cannot invoice an Organization A quote', '%quote not found%');
select pg_temp.login('cccccccc-0000-4000-8000-000000000003');
select pg_temp.throws(format($q$select public.create_invoice_from_quote(%L)$q$, pg_temp.get('q_inv')),
  'M3. Viewer cannot create invoices from quotes', '%insufficient permissions%');

-- Public link
reset role;
select pg_temp.put('inv_q_key', (select public_key from public.invoices where id = pg_temp.get('inv_q')::uuid));
select pg_temp.login(null);
select pg_temp.ok(
  (select (j->>'total_minor')::bigint = 12100 and j->>'status' = 'paid' and (j->>'number')::int = 2
          and j->>'payment_details' like 'IBAN%' and jsonb_array_length(j->'items') = 1
   from (select public.get_public_invoice(pg_temp.get('inv1_key')) j) s),
  'M3. Anonymous customer can open a sent invoice with payment details');
select pg_temp.ok(public.get_public_invoice(pg_temp.get('inv_q_key')) is null,
  'M3. A draft invoice cannot be opened by its link');
select pg_temp.throws('select * from public.invoices', 'M3. Anonymous visitor cannot read invoices', '%permission denied%');
select pg_temp.throws(format($q$select public.invoice_summary(%L)$q$, pg_temp.get('org_a')),
  'M3. Anonymous visitor cannot read invoice totals', '%permission denied%');

-- Summary
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.ok(
  (select paid_month_total_minor = 12100 and paid_month_count = 1 and unpaid_count = 0 and draft_count = 1
   from public.invoice_summary(pg_temp.get('org_a')::uuid)),
  'M3. Dashboard totals add up the organization''s invoices');
select pg_temp.ok((select count(*) from public.invoice_summary(pg_temp.get('org_b')::uuid)) = 0,
  'M3. User A cannot read Organization B invoice totals');

-- =============================================================================
-- Example data
-- =============================================================================
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.throws(format($q$select public.load_sample_data(%L)$q$, pg_temp.get('org_a')),
  'Sample. Example data is refused in an organization that already has data', '%empty organization%');
select pg_temp.put('org_s', public.create_organization('Sample Org')::text);
select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
select pg_temp.throws(format($q$select public.load_sample_data(%L)$q$, pg_temp.get('org_s')),
  'Sample. Another organization''s owner cannot load example data here', '%insufficient permissions%');
select pg_temp.ok(not public.has_sample_data(pg_temp.get('org_s')::uuid), 'Sample. Outsiders learn nothing from has_sample_data');
select pg_temp.login(null);
select pg_temp.throws(format($q$select public.load_sample_data(%L)$q$, pg_temp.get('org_s')),
  'Sample. Anonymous visitors cannot load example data', '%permission denied%');

select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
select public.load_sample_data(pg_temp.get('org_s')::uuid);
select pg_temp.ok(public.has_sample_data(pg_temp.get('org_s')::uuid), 'Sample. Owner can load example data into an empty organization');
select pg_temp.ok(
  (select count(*) = 4 from public.leads where organization_id = pg_temp.get('org_s')::uuid)
  and (select count(*) = 3 from public.quotes where organization_id = pg_temp.get('org_s')::uuid)
  and (select status = 'won' from public.leads where organization_id = pg_temp.get('org_s')::uuid and name = 'Mark Peters')
  and (select status = 'quoted' from public.leads where organization_id = pg_temp.get('org_s')::uuid and name = 'Lisa de Vries'),
  'Sample. Example leads and quotes span the pipeline');
select pg_temp.ok(
  (select bool_and(number is null and status = 'draft') from public.invoices where organization_id = pg_temp.get('org_s')::uuid),
  'Sample. Example data never uses up an invoice number');
select pg_temp.ok(
  (select count(*) = 3 from public.catalog_items where organization_id = pg_temp.get('org_s')::uuid)
  and (select view_count = 2 and sent_at < now() - interval '2 days' from public.quotes
       where organization_id = pg_temp.get('org_s')::uuid and status = 'sent'),
  'Sample. Example data includes a price list and an opened quote to follow up');
select pg_temp.throws(format($q$select public.load_sample_data(%L)$q$, pg_temp.get('org_s')),
  'Sample. Example data cannot be loaded twice', '%empty organization%');
select pg_temp.throws('select * from private.sample_records',
  'Sample. The record of example rows is not readable by users', '%permission denied%');

-- A real record added afterwards survives removal
insert into public.contacts (organization_id, name) values (pg_temp.get('org_s')::uuid, 'Real customer');
insert into public.catalog_items (organization_id, name, unit_price_minor) values (pg_temp.get('org_s')::uuid, 'Real price', 100);
select public.remove_sample_data(pg_temp.get('org_s')::uuid);
select pg_temp.ok(
  (select count(*) = 0 from public.leads where organization_id = pg_temp.get('org_s')::uuid)
  and (select count(*) = 0 from public.quotes where organization_id = pg_temp.get('org_s')::uuid)
  and (select count(*) = 0 from public.invoices where organization_id = pg_temp.get('org_s')::uuid)
  and (select array_agg(name) = array['Real customer'] from public.contacts where organization_id = pg_temp.get('org_s')::uuid)
  and (select array_agg(name) = array['Real price'] from public.catalog_items where organization_id = pg_temp.get('org_s')::uuid)
  and not public.has_sample_data(pg_temp.get('org_s')::uuid),
  'Sample. Removing example data removes exactly the example rows');

-- =============================================================================
-- Opened tracking and price list
-- =============================================================================
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
insert into public.quotes (organization_id, title, customer_name) values (pg_temp.get('org_a')::uuid, 'View test', 'V');
reset role;
select pg_temp.put('vq', (select id::text from public.quotes where title = 'View test'));
select pg_temp.put('vq_key', (select public_key from public.quotes where title = 'View test'));
insert into public.quote_items (organization_id, quote_id, description, unit_price_minor)
values (pg_temp.get('org_a')::uuid, pg_temp.get('vq')::uuid, 'x', 100);

select pg_temp.login(null);
select public.record_document_view('quote', pg_temp.get('vq_key'));
reset role;
select pg_temp.ok((select view_count = 0 from public.quotes where id = pg_temp.get('vq')::uuid),
  'Views. Opening a draft is not recorded');
update public.quotes set status = 'sent' where id = pg_temp.get('vq')::uuid;

select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
select public.record_document_view('quote', pg_temp.get('vq_key'));
reset role;
select pg_temp.ok((select view_count = 0 from public.quotes where id = pg_temp.get('vq')::uuid),
  'Views. The business opening its own link is not counted');

select pg_temp.login(null);
select public.record_document_view('quote', pg_temp.get('vq_key'));
select public.record_document_view('quote', pg_temp.get('vq_key'));
reset role;
select pg_temp.ok((select view_count = 2 and first_viewed_at is not null and last_viewed_at >= first_viewed_at
                   from public.quotes where id = pg_temp.get('vq')::uuid),
  'Views. Customer opens are counted');
select pg_temp.login(null);
select pg_temp.throws($q$update public.quotes set view_count = 999$q$,
  'Views. Anonymous visitors cannot write view counts directly', '%permission denied%');
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.throws(format($q$update public.quotes set view_count = 999 where id = %L$q$, pg_temp.get('vq')),
  'Views. Members cannot fake view counts', '%permission denied%');

-- Price list
insert into public.catalog_items (organization_id, name, unit_price_minor, tax_rate_bp)
values (pg_temp.get('org_a')::uuid, 'Labour (hour)', 4500, 2100);
select pg_temp.pass('Price. Owner can add a price list item');
select pg_temp.throws(
  format($q$insert into public.catalog_items (organization_id, name, unit_price_minor) values (%L, 'x', 1)$q$, pg_temp.get('org_b')),
  'Price. User A cannot add to Organization B''s price list', '%row-level security%');
select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
select pg_temp.ok((select count(*) = 0 from public.catalog_items), 'Price. User B cannot see Organization A''s prices');
select pg_temp.login('cccccccc-0000-4000-8000-000000000003');
select pg_temp.ok((select count(*) = 1 from public.catalog_items), 'Price. Viewer can read the price list');
select pg_temp.ok(pg_temp.affected('delete from public.catalog_items') = 0, 'Price. Viewer cannot delete price list items');
select pg_temp.login(null);
select pg_temp.throws('select * from public.catalog_items', 'Price. Anonymous visitors cannot read prices', '%permission denied%');

-- =============================================================================
-- Business details
-- =============================================================================
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.ok(pg_temp.affected(format($q$update public.organizations set business_address = 'Main St 1, Amsterdam', tax_id = 'NL123456789B01', contact_phone = '+31 6 1234 5678', contact_email = 'hi@a.test' where id = %L$q$, pg_temp.get('org_a'))) = 1,
  'Business. Owner can set business details');
select pg_temp.login('dddddddd-0000-4000-8000-000000000004');
select pg_temp.ok(pg_temp.affected(format($q$update public.organizations set tax_id = 'X' where id = %L$q$, pg_temp.get('org_a'))) = 0,
  'Business. A member cannot change business details');
select pg_temp.login(null);
select pg_temp.ok(
  (select public.get_public_quote(pg_temp.get('vq_key')) -> 'business' ->> 'tax_id') = 'NL123456789B01',
  'Business. Public quote shows the business details');
reset role;
insert into public.invoices (organization_id, title, customer_name, customer_address)
values (pg_temp.get('org_a')::uuid, 'Address test', 'C', 'Old Rd 2');
select pg_temp.put('ai', (select id::text from public.invoices where title = 'Address test'));
insert into public.invoice_items (organization_id, invoice_id, description, unit_price_minor)
values (pg_temp.get('org_a')::uuid, pg_temp.get('ai')::uuid, 'x', 100);
update public.invoices set status = 'sent' where id = pg_temp.get('ai')::uuid;
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.throws(format($q$update public.invoices set customer_address = 'New' where id = %L$q$, pg_temp.get('ai')),
  'Business. A sent invoice''s customer address is locked', '%locked%');
reset role;
select pg_temp.put('ai_key', (select public_key from public.invoices where id = pg_temp.get('ai')::uuid));
select pg_temp.login(null);
select pg_temp.ok((public.get_public_invoice(pg_temp.get('ai_key')) ->> 'customer_address') = 'Old Rd 2',
  'Business. Public invoice shows the customer address');

-- =============================================================================
-- Monthly goal
-- =============================================================================
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.ok(pg_temp.affected(format($q$update public.organizations set monthly_goal_minor = 500000 where id = %L$q$, pg_temp.get('org_a'))) = 1,
  'Goal. Owner can set the monthly goal');
select pg_temp.login('dddddddd-0000-4000-8000-000000000004');
select pg_temp.ok(pg_temp.affected(format($q$update public.organizations set monthly_goal_minor = 1 where id = %L$q$, pg_temp.get('org_a'))) = 0,
  'Goal. A member cannot change the goal');
select pg_temp.ok((select monthly_goal_minor = 500000 from public.organizations where id = pg_temp.get('org_a')::uuid),
  'Goal. Members can see the goal');
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.throws(format($q$update public.organizations set monthly_goal_minor = 0 where id = %L$q$, pg_temp.get('org_a')),
  'Goal. A goal of zero is refused', '%check constraint%');

-- =============================================================================
-- Quote replies
-- =============================================================================
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
insert into public.quotes (organization_id, title, customer_name) values (pg_temp.get('org_a')::uuid, 'Reply test', 'R');
reset role;
select pg_temp.put('rq', (select id::text from public.quotes where title = 'Reply test'));
select pg_temp.put('rq_key', (select public_key from public.quotes where title = 'Reply test'));
insert into public.quote_items (organization_id, quote_id, description, unit_price_minor)
values (pg_temp.get('org_a')::uuid, pg_temp.get('rq')::uuid, 'x', 100);

select pg_temp.login(null);
select pg_temp.throws(format($q$select public.post_quote_message(%L, 'Hello?')$q$, pg_temp.get('rq_key')),
  'Replies. A draft cannot be messaged', '%quote not found%');
reset role;
update public.quotes set status = 'sent' where id = pg_temp.get('rq')::uuid;

select pg_temp.login(null);
select public.post_quote_message(pg_temp.get('rq_key'), '  Can you do it without the shower?  ');
reset role;
select pg_temp.ok((select author = 'customer' and body = 'Can you do it without the shower?' and created_by is null
                   from public.quote_messages where quote_id = pg_temp.get('rq')::uuid),
  'Replies. A customer can ask a question from the link');
select pg_temp.login(null);
select pg_temp.throws(format($q$select public.post_quote_message(%L, '   ')$q$, pg_temp.get('rq_key')),
  'Replies. An empty message is refused', '%write a message%');
select pg_temp.throws(format($q$select public.post_quote_message(%L, repeat('x', 2001))$q$, pg_temp.get('rq_key')),
  'Replies. An overlong message is refused', '%too long%');
select pg_temp.throws($q$select public.post_quote_message('00000000000000000000000000000000', 'hi')$q$,
  'Replies. An unknown link is refused', '%quote not found%');
select pg_temp.throws(format($q$insert into public.quote_messages (organization_id, quote_id, body) values (%L, %L, 'x')$q$,
    pg_temp.get('org_a'), pg_temp.get('rq')),
  'Replies. Anonymous visitors cannot insert messages directly', '%permission denied%');
select pg_temp.throws($q$select * from public.quote_messages$q$,
  'Replies. Anonymous visitors cannot read messages directly', '%permission denied%');
select public.post_quote_message(pg_temp.get('rq_key'), 'two');
select public.post_quote_message(pg_temp.get('rq_key'), 'three');
select public.post_quote_message(pg_temp.get('rq_key'), 'four');
select public.post_quote_message(pg_temp.get('rq_key'), 'five');
select pg_temp.throws(format($q$select public.post_quote_message(%L, 'six')$q$, pg_temp.get('rq_key')),
  'Replies. Message flooding is slowed down', '%too many messages%');
reset role;

-- The business answers from the app; authorship cannot be faked.
select pg_temp.login('dddddddd-0000-4000-8000-000000000004');
insert into public.quote_messages (organization_id, quote_id, body)
values (pg_temp.get('org_a')::uuid, pg_temp.get('rq')::uuid, 'Yes, that saves 649.');
reset role;
select pg_temp.ok((select author = 'business' and created_by = 'dddddddd-0000-4000-8000-000000000004'
                   from public.quote_messages where quote_id = pg_temp.get('rq')::uuid and body like 'Yes,%'),
  'Replies. A member can answer, as the business');
select pg_temp.login('dddddddd-0000-4000-8000-000000000004');
select pg_temp.throws(format($q$insert into public.quote_messages (organization_id, quote_id, body, author) values (%L, %L, 'x', 'customer')$q$,
    pg_temp.get('org_a'), pg_temp.get('rq')),
  'Replies. The app cannot write as the customer', '%permission denied%');
select pg_temp.login('cccccccc-0000-4000-8000-000000000003');
select pg_temp.throws(format($q$insert into public.quote_messages (organization_id, quote_id, body) values (%L, %L, 'x')$q$,
    pg_temp.get('org_a'), pg_temp.get('rq')),
  'Replies. A viewer cannot answer', '%row-level security%');
select pg_temp.ok((select count(*) = 6 from public.quote_messages where quote_id = pg_temp.get('rq')::uuid),
  'Replies. A viewer can read the conversation');
select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
select pg_temp.ok((select count(*) = 0 from public.quote_messages where quote_id = pg_temp.get('rq')::uuid),
  'Replies. Another organization cannot read the conversation');
select pg_temp.throws(format($q$insert into public.quote_messages (organization_id, quote_id, body) values (%L, %L, 'x')$q$,
    pg_temp.get('org_a'), pg_temp.get('rq')),
  'Replies. Another organization cannot post', '%row-level security%');
select pg_temp.throws(format($q$insert into public.quote_messages (organization_id, quote_id, body) values (%L, %L, 'x')$q$,
    pg_temp.get('org_b'), pg_temp.get('rq')),
  'Replies. A message cannot be attached to another organization''s quote', '%violates foreign key%');

select pg_temp.login(null);
select pg_temp.ok((select jsonb_array_length(public.get_public_quote(pg_temp.get('rq_key')) -> 'messages') = 6),
  'Replies. The customer sees the whole conversation');

-- Signed answers
select pg_temp.throws(format($q$select public.answer_quote(%L, true, '  ')$q$, pg_temp.get('rq_key')),
  'Replies. Accepting needs a typed name', '%full name%');
select public.answer_quote(pg_temp.get('rq_key'), true, '  Lisa de Vries ');
reset role;
select pg_temp.ok((select status = 'accepted' and accepted_name = 'Lisa de Vries' and responded_at is not null
                   from public.quotes where id = pg_temp.get('rq')::uuid),
  'Replies. Acceptance is signed with the customer''s name');
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.throws(format($q$update public.quotes set accepted_name = 'Someone else' where id = %L$q$, pg_temp.get('rq')),
  'Replies. Nobody in the app can change the signature', '%permission denied%');
reset role;
update public.quote_messages set created_at = now() - interval '1 hour' where quote_id = pg_temp.get('rq')::uuid;
select pg_temp.login(null);
select public.post_quote_message(pg_temp.get('rq_key'), 'When can you start?');
reset role;
select pg_temp.ok((select count(*) = 7 from public.quote_messages where quote_id = pg_temp.get('rq')::uuid),
  'Replies. Customers can still ask after accepting');
update public.quotes set status = 'sent' where id = pg_temp.get('rq')::uuid;
select pg_temp.ok((select accepted_name is null from public.quotes where id = pg_temp.get('rq')::uuid),
  'Replies. Sending again clears the old signature');

select pg_temp.login(null);
select public.answer_quote(pg_temp.get('rq_key'), false, null, 'Too expensive for now');
reset role;
select pg_temp.ok((select status = 'declined' and decline_reason = 'Too expensive for now' and accepted_name is null
                   from public.quotes where id = pg_temp.get('rq')::uuid),
  'Replies. A decline can carry a reason');
select pg_temp.login(null);
select pg_temp.throws(format($q$select public.post_quote_message(%L, 'hello')$q$, pg_temp.get('rq_key')),
  'Replies. A declined quote is closed for messages', '%closed%');
select pg_temp.throws(format($q$select public.answer_quote(%L, true, 'X')$q$, pg_temp.get('rq_key')),
  'Replies. An answered quote cannot be answered again', '%already been answered%');
reset role;

-- =============================================================================
-- Reminders
-- =============================================================================
reset role;
insert into public.quotes (organization_id, title, customer_name) values (pg_temp.get('org_a')::uuid, 'Remind test', 'R');
select pg_temp.put('rmq', (select id::text from public.quotes where title = 'Remind test'));
insert into public.quote_items (organization_id, quote_id, description, unit_price_minor)
values (pg_temp.get('org_a')::uuid, pg_temp.get('rmq')::uuid, 'x', 100);

select pg_temp.login('dddddddd-0000-4000-8000-000000000004');
select pg_temp.throws(format($q$update public.quotes set reminded_at = now() where id = %L$q$, pg_temp.get('rmq')),
  'Reminders. A draft cannot be marked as reminded', '%only a sent document%');
reset role;
update public.quotes set status = 'sent' where id = pg_temp.get('rmq')::uuid;

select pg_temp.login('dddddddd-0000-4000-8000-000000000004');
select pg_temp.ok(pg_temp.affected(format($q$update public.quotes set reminded_at = '2000-01-01' where id = %L$q$, pg_temp.get('rmq'))) = 1,
  'Reminders. A member can mark a sent quote as reminded');
reset role;
select pg_temp.ok((select reminded_at = now() from public.quotes where id = pg_temp.get('rmq')::uuid),
  'Reminders. The database stamps its own time, not the one sent');
select pg_temp.ok((select count(*) from public.audit_logs where action = 'quote.reminded' and entity_id = pg_temp.get('rmq')::uuid) = 1,
  'Reminders. A reminder is audited');
update public.quotes set reminded_at = null where id = pg_temp.get('rmq')::uuid;

select pg_temp.login('cccccccc-0000-4000-8000-000000000003');
select pg_temp.ok(pg_temp.affected(format($q$update public.quotes set reminded_at = now() where id = %L$q$, pg_temp.get('rmq'))) = 0,
  'Reminders. A viewer cannot mark a quote as reminded');
select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
select pg_temp.ok(pg_temp.affected(format($q$update public.quotes set reminded_at = now() where id = %L$q$, pg_temp.get('rmq'))) = 0,
  'Reminders. Another organization cannot mark a quote as reminded');
select pg_temp.login(null);
select pg_temp.throws(format($q$update public.quotes set reminded_at = now() where id = %L$q$, pg_temp.get('rmq')),
  'Reminders. An anonymous visitor cannot mark a quote as reminded', '%permission denied%');
reset role;
select pg_temp.ok((select reminded_at is null from public.quotes where id = pg_temp.get('rmq')::uuid),
  'Reminders. The quote is unchanged after refused attempts');

select pg_temp.login('dddddddd-0000-4000-8000-000000000004');
update public.quotes set reminded_at = now() where id = pg_temp.get('rmq')::uuid;
select pg_temp.throws(format($q$update public.quotes set reminded_at = now(), title = 'Changed' where id = %L$q$, pg_temp.get('rmq')),
  'Reminders. Reminding does not unlock other fields', '%locked%');
update public.quotes set status = 'draft' where id = pg_temp.get('rmq')::uuid;
reset role;
select pg_temp.ok((select reminded_at is null from public.quotes where id = pg_temp.get('rmq')::uuid),
  'Reminders. A status change clears the reminder');

insert into public.invoices (organization_id, title, customer_name) values (pg_temp.get('org_a')::uuid, 'Remind inv', 'R');
select pg_temp.put('rmi', (select id::text from public.invoices where title = 'Remind inv'));
select pg_temp.put('rmi_key', (select public_key from public.invoices where title = 'Remind inv'));
insert into public.invoice_items (organization_id, invoice_id, description, unit_price_minor)
values (pg_temp.get('org_a')::uuid, pg_temp.get('rmi')::uuid, 'x', 100);
update public.invoices set status = 'sent' where id = pg_temp.get('rmi')::uuid;
select pg_temp.login('dddddddd-0000-4000-8000-000000000004');
select pg_temp.ok(pg_temp.affected(format($q$update public.invoices set reminded_at = now() where id = %L$q$, pg_temp.get('rmi'))) = 1,
  'Reminders. A member can mark a sent invoice as reminded');
select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
select pg_temp.ok(pg_temp.affected(format($q$update public.invoices set reminded_at = null where id = %L$q$, pg_temp.get('rmi'))) = 0,
  'Reminders. Another organization cannot touch an invoice reminder');
reset role;
select pg_temp.ok((select count(*) from public.audit_logs where action = 'invoice.reminded' and entity_id = pg_temp.get('rmi')::uuid) = 1,
  'Reminders. An invoice reminder is audited');
update public.invoices set status = 'paid' where id = pg_temp.get('rmi')::uuid;
select pg_temp.ok((select reminded_at is null from public.invoices where id = pg_temp.get('rmi')::uuid),
  'Reminders. Marking an invoice paid clears the reminder');
select pg_temp.login('dddddddd-0000-4000-8000-000000000004');
select pg_temp.throws(format($q$update public.invoices set reminded_at = now() where id = %L$q$, pg_temp.get('rmi')),
  'Reminders. A paid invoice cannot be reminded', '%only a sent document%');
reset role;

-- =============================================================================
-- Logo, standard texts and search
-- =============================================================================
reset role;
select pg_temp.put('png', 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==');

select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.ok(pg_temp.affected(format($q$update public.organizations set logo = %L, quote_valid_days = 30,
    quote_default_notes = 'Prices include travel.' where id = %L$q$, pg_temp.get('png'), pg_temp.get('org_a'))) = 1,
  'Logo. The owner can set a logo and standard texts');
select pg_temp.throws(format($q$update public.organizations set logo = 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=' where id = %L$q$, pg_temp.get('org_a')),
  'Logo. An SVG logo is refused', '%logo%');
select pg_temp.throws(format($q$update public.organizations set logo = 'javascript:alert(1)' where id = %L$q$, pg_temp.get('org_a')),
  'Logo. A non-image logo is refused', '%logo%');
select pg_temp.throws(format($q$update public.organizations set logo = 'data:image/png;base64,' || repeat('A', 150000) where id = %L$q$, pg_temp.get('org_a')),
  'Logo. An oversized logo is refused', '%logo%');
select pg_temp.throws(format($q$update public.organizations set quote_valid_days = 0 where id = %L$q$, pg_temp.get('org_a')),
  'Logo. A quote validity of 0 days is refused', '%quote_valid_days%');

select pg_temp.login('eeeeeeee-0000-4000-8000-000000000005');
select pg_temp.ok(pg_temp.affected(format($q$update public.organizations set logo = null where id = %L$q$, pg_temp.get('org_a'))) = 0,
  'Logo. An admin cannot change the logo (owners only)');
select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
select pg_temp.ok(pg_temp.affected(format($q$update public.organizations set logo = null where id = %L$q$, pg_temp.get('org_a'))) = 0,
  'Logo. Another organization cannot change the logo');
reset role;
select pg_temp.ok((select logo = pg_temp.get('png') from public.organizations where id = pg_temp.get('org_a')::uuid),
  'Logo. The logo is unchanged after refused attempts');
select pg_temp.ok((select count(*) from public.audit_logs where action = 'organization.updated'
                     and entity_id = pg_temp.get('org_a')::uuid and metadata->'fields' ? 'logo') = 1,
  'Logo. Changing the logo is audited');

-- The logo behind public links
select pg_temp.put('logo_sent_key', (select public_key from public.quotes where id = pg_temp.get('rmq')::uuid));
update public.quotes set status = 'sent' where id = pg_temp.get('rmq')::uuid;
insert into public.quotes (organization_id, title, customer_name) values (pg_temp.get('org_a')::uuid, 'Logo draft', 'L');
select pg_temp.put('logo_draft_key', (select public_key from public.quotes where title = 'Logo draft'));
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.put('logo_form_key', public.configure_inquiry_form(pg_temp.get('org_a')::uuid, true));
select pg_temp.login(null);
select pg_temp.ok(public.get_public_logo(pg_temp.get('logo_sent_key')) = pg_temp.get('png'),
  'Logo. A customer sees the logo on a sent quote');
select pg_temp.ok(public.get_public_logo(pg_temp.get('rmi_key')) = pg_temp.get('png'),
  'Logo. A customer sees the logo on a sent invoice');
select pg_temp.ok(public.get_public_logo(pg_temp.get('logo_form_key')) = pg_temp.get('png'),
  'Logo. A visitor sees the logo on the inquiry form');
select pg_temp.ok(public.get_public_logo(pg_temp.get('logo_draft_key')) is null,
  'Logo. A draft quote link shows no logo');
select pg_temp.ok(public.get_public_logo('00000000000000000000000000000000') is null
                  and public.get_public_logo('not a key') is null,
  'Logo. Unknown links show no logo');
select pg_temp.throws(format($q$select quote_default_notes from public.organizations where id = %L$q$, pg_temp.get('org_a')),
  'Logo. An anonymous visitor cannot read business settings', '%permission denied%');
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
select public.configure_inquiry_form(pg_temp.get('org_a')::uuid, false);
select pg_temp.login(null);
select pg_temp.ok(public.get_public_logo(pg_temp.get('logo_form_key')) is null,
  'Logo. A disabled form shows no logo');
reset role;

-- Search
insert into public.contacts (organization_id, name, email, phone)
values (pg_temp.get('org_a')::uuid, 'Searchable Sanne', 'sanne@example.com', '+31 6 1234 5678'),
       (pg_temp.get('org_b')::uuid, 'Searchable Bert', 'bert@example.com', null);
select pg_temp.put('search_qnum', (select number::text from public.quotes where id = pg_temp.get('rmq')::uuid));

select pg_temp.login('dddddddd-0000-4000-8000-000000000004');
select pg_temp.ok((select count(*) from public.search_organization(pg_temp.get('org_a')::uuid, 'searchable')
                    where kind = 'customer' and title = 'Searchable Sanne') = 1,
  'Search. A member finds a customer by name');
select pg_temp.ok((select count(*) from public.search_organization(pg_temp.get('org_a')::uuid, '0612345678')
                    where title = 'Searchable Sanne') = 1,
  'Search. A customer is found by phone number, however it is written');
select pg_temp.ok((select count(*) from public.search_organization(pg_temp.get('org_a')::uuid, 'Q-' || lpad(pg_temp.get('search_qnum'), 4, '0'))
                    where kind = 'quote' and id = pg_temp.get('rmq')::uuid) = 1,
  'Search. A quote is found by its number');
select pg_temp.ok((select count(*) from public.search_organization(pg_temp.get('org_a')::uuid, 'searchable') where title = 'Searchable Bert') = 0,
  'Search. Another organization''s customer is never in the results');
select pg_temp.ok((select count(*) from public.search_organization(pg_temp.get('org_b')::uuid, 'searchable')) = 0,
  'Search. Searching an organization you are not in finds nothing');
select pg_temp.ok((select count(*) from public.search_organization(pg_temp.get('org_a')::uuid, '%%')) = 0,
  'Search. Wildcards are searched for literally');
select pg_temp.ok((select count(*) from public.search_organization(pg_temp.get('org_a')::uuid, 'x')) = 0,
  'Search. One letter is too short to search');
select pg_temp.login(null);
select pg_temp.throws(format($q$select * from public.search_organization(%L, 'searchable')$q$, pg_temp.get('org_a')),
  'Search. An anonymous visitor cannot search', '%permission denied%');
reset role;

-- =============================================================================
-- Community: profiles, posts, messages, blocks and reports
-- =============================================================================
-- Ann, Ben, Cat and Dan use the community. Ann is also the owner of Org A's
-- neighbour "Ann's Tiling"; Org B is someone else's business.
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('c0000000-0000-4000-8000-0000000000a1', 'ann@test.meridian', now(), '{"display_name":"Ann"}'),
  ('c0000000-0000-4000-8000-0000000000b2', 'ben@test.meridian', now(), '{"display_name":"Ben"}'),
  ('c0000000-0000-4000-8000-0000000000c3', 'cat@test.meridian', now(), '{"display_name":"Cat"}'),
  ('c0000000-0000-4000-8000-0000000000d4', 'dan@test.meridian', now(), '{"display_name":"Dan"}');

select pg_temp.login(null);
select pg_temp.throws('select * from public.community_posts', 'Community. An anonymous visitor cannot read posts', '%permission denied%');
select pg_temp.throws('select * from public.community_profiles', 'Community. An anonymous visitor cannot read profiles', '%permission denied%');

select pg_temp.login('c0000000-0000-4000-8000-0000000000a1');
select pg_temp.put('ann_org', public.create_organization('Ann''s Tiling', 'EUR', 'Europe/Amsterdam')::text);
select pg_temp.throws($q$insert into public.community_posts (author_id, body) values ('c0000000-0000-4000-8000-0000000000a1', 'Hello')$q$,
  'Community. You need a profile before you can post', '%create your community profile first%');
select pg_temp.throws($q$insert into public.community_profiles (user_id, name, headline) values ('c0000000-0000-4000-8000-0000000000b2', 'Fake Ben', 'Not Ben')$q$,
  'Community. You cannot create a profile for someone else', '%row-level security%');
insert into public.community_profiles (user_id, name, headline, website)
values ('c0000000-0000-4000-8000-0000000000a1', '  Ann de Wit ', 'Tiler at Ann''s Tiling', 'https://ann.example');
select pg_temp.ok((select name from public.community_profiles where user_id = 'c0000000-0000-4000-8000-0000000000a1') = 'Ann de Wit',
  'Community. Names are trimmed');
select pg_temp.throws($q$update public.community_profiles set website = 'javascript:alert(1)' where user_id = 'c0000000-0000-4000-8000-0000000000a1'$q$,
  'Community. A website must be an https link', '%check constraint%');
insert into public.community_credentials (user_id, kind, place, title, status, start_year, end_year)
values ('c0000000-0000-4000-8000-0000000000a1', 'education', 'MIT', 'BSc Civil Engineering', 'graduated', 2016, 2020);
select pg_temp.throws($q$insert into public.community_credentials (user_id, kind, place, title, status) values ('c0000000-0000-4000-8000-0000000000a1', 'work', 'Ann''s Tiling', 'Owner', 'graduated')$q$,
  'Community. Work entries use work statuses only', '%check constraint%');
insert into public.community_posts (author_id, body, organization_id)
values ('c0000000-0000-4000-8000-0000000000a1', 'At Ann''s Tiling we do bathrooms.', pg_temp.get('ann_org')::uuid);
select pg_temp.put('ann_post', (select id::text from public.community_posts where author_id = 'c0000000-0000-4000-8000-0000000000a1'));
select pg_temp.ok((select business_name from public.community_posts where id = pg_temp.get('ann_post')::uuid) = 'Ann''s Tiling',
  'Community. A post about your business carries its name');
select pg_temp.throws(format($q$insert into public.community_posts (author_id, body, organization_id) values ('c0000000-0000-4000-8000-0000000000a1', 'Not mine', %L)$q$, pg_temp.get('org_b')),
  'Community. You cannot post as a business you are not in', '%insufficient permissions%');
select pg_temp.throws($q$insert into public.community_posts (author_id, body, business_name) values ('c0000000-0000-4000-8000-0000000000a1', 'Hi', 'Apple')$q$,
  'Community. You cannot set the business name yourself', '%permission denied%');
select pg_temp.throws($q$insert into public.community_posts (author_id, body) values ('c0000000-0000-4000-8000-0000000000b2', 'Pretending to be Ben')$q$,
  'Community. You cannot post as someone else', '%row-level security%');

select pg_temp.login('c0000000-0000-4000-8000-0000000000b2');
select pg_temp.ok((select count(*) from public.community_profiles where user_id = 'c0000000-0000-4000-8000-0000000000a1') = 1,
  'Community. Signed-in people can see each other''s profiles');
select pg_temp.ok((select count(*) from public.community_credentials where user_id = 'c0000000-0000-4000-8000-0000000000a1') = 1,
  'Community. Signed-in people can see each other''s education and work');
select pg_temp.ok((select count(*) from public.community_posts where id = pg_temp.get('ann_post')::uuid) = 1,
  'Community. Signed-in people can see each other''s posts');
select pg_temp.ok(pg_temp.affected($q$update public.community_profiles set headline = 'Hacked' where user_id = 'c0000000-0000-4000-8000-0000000000a1'$q$) = 0,
  'Community. You cannot change someone else''s profile');
select pg_temp.ok(pg_temp.affected(format($q$delete from public.community_posts where id = %L$q$, pg_temp.get('ann_post'))) = 0,
  'Community. You cannot delete someone else''s post');
select pg_temp.ok(pg_temp.affected($q$delete from public.community_credentials where user_id = 'c0000000-0000-4000-8000-0000000000a1'$q$) = 0,
  'Community. You cannot delete someone else''s education or work');
select pg_temp.throws($q$select public.community_send_message('c0000000-0000-4000-8000-0000000000a1', 'Hi Ann')$q$,
  'Community. You need a profile before you can message', '%create your community profile first%');
insert into public.community_profiles (user_id, name, headline) values ('c0000000-0000-4000-8000-0000000000b2', 'Ben', 'Painter');
select pg_temp.put('thread_ab', public.community_send_message('c0000000-0000-4000-8000-0000000000a1', 'Hi Ann, do you also do kitchens?')::text);
select pg_temp.ok(public.community_send_message('c0000000-0000-4000-8000-0000000000a1', 'Second message')::text = pg_temp.get('thread_ab'),
  'Community. Messages between the same two people share one conversation');
select pg_temp.throws($q$select public.community_send_message('c0000000-0000-4000-8000-0000000000b2', 'Me')$q$,
  'Community. You cannot message yourself', '%cannot message yourself%');
select pg_temp.throws(format($q$insert into public.community_messages (thread_id, sender_id, body) values (%L, 'c0000000-0000-4000-8000-0000000000b2', 'Direct')$q$, pg_temp.get('thread_ab')),
  'Community. Messages cannot be written directly', '%permission denied%');
select pg_temp.ok(public.community_unread_count() = 0, 'Community. Your own messages are not unread for you');

select pg_temp.login('c0000000-0000-4000-8000-0000000000a1');
select pg_temp.ok(public.community_unread_count() = 1, 'Community. The recipient has one unread conversation');
select pg_temp.ok((select other_name = 'Ben' and unread and not last_from_me and last_message = 'Second message' from public.community_inbox()),
  'Community. The inbox shows who wrote, the last message and that it is unread');
select public.community_mark_read(pg_temp.get('thread_ab')::uuid);
select pg_temp.ok(public.community_unread_count() = 0, 'Community. Opening a conversation marks it read');
select pg_temp.ok((select count(*) from public.community_messages where thread_id = pg_temp.get('thread_ab')::uuid) = 2,
  'Community. Both people can read their conversation');

select pg_temp.login('c0000000-0000-4000-8000-0000000000c3');
insert into public.community_profiles (user_id, name, headline, accepts_messages)
values ('c0000000-0000-4000-8000-0000000000c3', 'Cat', 'Student', false);
select pg_temp.ok((select count(*) from public.community_threads where id = pg_temp.get('thread_ab')::uuid) = 0,
  'Community. Others cannot see a conversation');
select pg_temp.ok((select count(*) from public.community_messages where thread_id = pg_temp.get('thread_ab')::uuid) = 0,
  'Community. Others cannot read a conversation''s messages');
select pg_temp.ok((select count(*) from public.community_inbox()) = 0, 'Community. Others'' conversations are not in your inbox');
reset role;
select pg_temp.put('ab_read', (select concat_ws('|', low_read_at, high_read_at) from public.community_threads where id = pg_temp.get('thread_ab')::uuid));
select pg_temp.login('c0000000-0000-4000-8000-0000000000c3');
select public.community_mark_read(pg_temp.get('thread_ab')::uuid);
reset role;
select pg_temp.ok((select concat_ws('|', low_read_at, high_read_at) from public.community_threads where id = pg_temp.get('thread_ab')::uuid) = pg_temp.get('ab_read'),
  'Community. Marking someone else''s conversation read does nothing');

select pg_temp.login('c0000000-0000-4000-8000-0000000000a1');
select pg_temp.throws($q$select public.community_send_message('c0000000-0000-4000-8000-0000000000c3', 'Hi Cat')$q$,
  'Community. You cannot start a conversation with someone who turned messages off', '%isn''t taking new messages%');

-- Blocking: Ann blocks Ben.
insert into public.community_blocks (blocker_id, blocked_id) values ('c0000000-0000-4000-8000-0000000000a1', 'c0000000-0000-4000-8000-0000000000b2');
select pg_temp.login('c0000000-0000-4000-8000-0000000000b2');
insert into public.community_posts (author_id, body) values ('c0000000-0000-4000-8000-0000000000b2', 'Ben''s painting post');
select pg_temp.ok((select count(*) from public.community_profiles where user_id = 'c0000000-0000-4000-8000-0000000000a1') = 0,
  'Community. A blocked person cannot see the blocker''s profile');
select pg_temp.ok((select count(*) from public.community_posts where author_id = 'c0000000-0000-4000-8000-0000000000a1') = 0,
  'Community. A blocked person cannot see the blocker''s posts');
select pg_temp.throws($q$select public.community_send_message('c0000000-0000-4000-8000-0000000000a1', 'Why?')$q$,
  'Community. A blocked person cannot message the blocker', '%can''t message this person%');
select pg_temp.ok((select count(*) from public.community_blocks) = 0, 'Community. You cannot see who blocked you');
select pg_temp.ok(public.community_unread_count() = 0 and (select count(*) from public.community_inbox()) = 0,
  'Community. A blocked conversation leaves the inbox');
select pg_temp.login('c0000000-0000-4000-8000-0000000000a1');
select pg_temp.ok((select count(*) from public.community_posts where author_id = 'c0000000-0000-4000-8000-0000000000b2') = 0,
  'Community. The blocker no longer sees the blocked person''s posts');
delete from public.community_blocks where blocked_id = 'c0000000-0000-4000-8000-0000000000b2';
select pg_temp.ok((select count(*) from public.community_posts where author_id = 'c0000000-0000-4000-8000-0000000000b2') = 1,
  'Community. Unblocking shows their posts again');

-- Reports: one hides the post for the reporter; three hide it for everyone.
select pg_temp.put('ben_post', (select id::text from public.community_posts where author_id = 'c0000000-0000-4000-8000-0000000000b2'));
insert into public.community_reports (reporter_id, post_id, reason)
values ('c0000000-0000-4000-8000-0000000000a1', pg_temp.get('ben_post')::uuid, 'spam');
select pg_temp.ok((select count(*) from public.community_posts where id = pg_temp.get('ben_post')::uuid) = 0,
  'Community. A post you reported disappears for you');
select pg_temp.throws(format($q$insert into public.community_reports (reporter_id, post_id, reason) values ('c0000000-0000-4000-8000-0000000000c3', %L, 'spam')$q$, pg_temp.get('ben_post')),
  'Community. You cannot report in someone else''s name', '%row-level security%');
select pg_temp.login('c0000000-0000-4000-8000-0000000000c3');
select pg_temp.ok((select count(*) from public.community_reports) = 0, 'Community. You cannot see other people''s reports');
select pg_temp.ok((select count(*) from public.community_posts where id = pg_temp.get('ben_post')::uuid) = 1,
  'Community. One report does not hide a post from others');
insert into public.community_reports (reporter_id, post_id, reason)
values ('c0000000-0000-4000-8000-0000000000c3', pg_temp.get('ben_post')::uuid, 'spam');
select pg_temp.login('c0000000-0000-4000-8000-0000000000d4');
insert into public.community_profiles (user_id, name, headline) values ('c0000000-0000-4000-8000-0000000000d4', 'Dan', 'Gardener');
insert into public.community_reports (reporter_id, post_id, reason)
values ('c0000000-0000-4000-8000-0000000000d4', pg_temp.get('ben_post')::uuid, 'harassment');
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.ok((select count(*) from public.community_posts where id = pg_temp.get('ben_post')::uuid) = 0,
  'Community. Three reports hide a post from everyone');
select pg_temp.login('c0000000-0000-4000-8000-0000000000b2');
select pg_temp.ok((select count(*) from public.community_posts where id = pg_temp.get('ben_post')::uuid) = 1,
  'Community. The author still sees their hidden post');

-- Limits.
select pg_temp.login('c0000000-0000-4000-8000-0000000000d4');
select pg_temp.throws($q$insert into public.community_posts (author_id, body) values ('c0000000-0000-4000-8000-0000000000d4', '   ')$q$,
  'Community. An empty post is refused', '%check constraint%');
insert into public.community_posts (author_id, body)
select 'c0000000-0000-4000-8000-0000000000d4', 'Post ' || g from generate_series(1, 10) g;
select pg_temp.throws($q$insert into public.community_posts (author_id, body) values ('c0000000-0000-4000-8000-0000000000d4', 'Eleventh')$q$,
  'Community. At most 10 posts a day', '%slow down%');
select pg_temp.throws($q$select public.community_send_message('c0000000-0000-4000-8000-0000000000b2', repeat('x', 2001))$q$,
  'Community. A message longer than 2000 characters is refused', '%1 to 2000 characters%');

-- Leaving: deleting your profile removes your posts and entries.
select pg_temp.login('c0000000-0000-4000-8000-0000000000a1');
delete from public.community_profiles where user_id = 'c0000000-0000-4000-8000-0000000000a1';
select pg_temp.ok((select count(*) from public.community_posts where author_id = 'c0000000-0000-4000-8000-0000000000a1') = 0
                  and (select count(*) from public.community_credentials where user_id = 'c0000000-0000-4000-8000-0000000000a1') = 0,
  'Community. Deleting your profile removes your posts and entries');
select pg_temp.login('c0000000-0000-4000-8000-0000000000b2');
select pg_temp.throws($q$select public.community_send_message('c0000000-0000-4000-8000-0000000000a1', 'Still there?')$q$,
  'Community. You cannot message someone who left the community', '%left the community%');
reset role;

-- =============================================================================
-- Plans
-- =============================================================================
-- Nobody but the server writes the subscription.
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.throws(
  format($q$update public.organization_billing set plan = 'team' where organization_id = %L$q$, pg_temp.get('org_a')),
  'Plans. An owner cannot change their own subscription', '%permission denied%');
select pg_temp.throws(
  format($q$insert into public.organization_billing (organization_id, plan, status) values (%L, 'team', 'active')$q$, pg_temp.get('org_b')),
  'Plans. Nobody can give a business a plan', '%permission denied%');
select pg_temp.ok((public.get_organization_plan(pg_temp.get('org_a')::uuid) ->> 'plan') = 'team',
  'Plans. Members see their plan');
select pg_temp.ok(public.get_organization_plan(pg_temp.get('org_b')::uuid) is null,
  'Plans. Outsiders get nothing');
select pg_temp.ok((select count(*) from public.organization_billing where organization_id = pg_temp.get('org_b')::uuid) = 0
                  and (select count(*) from public.organization_billing where organization_id = pg_temp.get('org_a')::uuid) = 1,
  'Plans. Members read only their own business''s subscription');
-- Before paid plans start, every business has everything in Team, free.
select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
select pg_temp.ok((public.get_organization_plan(pg_temp.get('org_b')::uuid) ->> 'plan') = 'team'
                  and (public.get_organization_plan(pg_temp.get('org_b')::uuid) ->> 'early_access')::boolean
                  and not (public.get_organization_plan(pg_temp.get('org_b')::uuid) ->> 'launched')::boolean
                  and (public.get_organization_plan(pg_temp.get('org_b')::uuid) ->> 'document_limit') is null
                  and jsonb_typeof(public.get_insights(pg_temp.get('org_b')::uuid) -> 'people') = 'array',
  'Early access. Before paid plans start, every business has everything in Team');
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.ok(not (public.get_organization_plan(pg_temp.get('org_a')::uuid) ->> 'early_access')::boolean,
  'Early access. A business that pays is on its own plan');
-- Paid plans start: everything below runs after that.
reset role;
update private.plan_launch set started_at = now() - interval '1 day';
select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
select pg_temp.ok((public.get_organization_plan(pg_temp.get('org_b')::uuid) ->> 'plan') = 'free'
                  and (public.get_organization_plan(pg_temp.get('org_b')::uuid) ->> 'launched')::boolean,
  'Plans. A business without a subscription is on Free');

-- Free: 10 quotes and 10 invoices a month, one person.
select pg_temp.put('org_free', public.create_organization('Free Org', 'EUR', 'Europe/Lisbon')::text);
insert into public.quotes (organization_id, title, customer_name)
select pg_temp.get('org_free')::uuid, 'Quote ' || g, 'Customer' from generate_series(1, 10) g;
select pg_temp.throws(
  format($q$insert into public.quotes (organization_id, title, customer_name) values (%L, 'Eleventh', 'Customer')$q$, pg_temp.get('org_free')),
  'Plans. Free allows 10 quotes a month', '%10 quotes a month%');
insert into public.invoices (organization_id, title, customer_name)
select pg_temp.get('org_free')::uuid, 'Invoice ' || g, 'Customer' from generate_series(1, 10) g;
select pg_temp.throws(
  format($q$insert into public.invoices (organization_id, title, customer_name) values (%L, 'Eleventh', 'Customer')$q$, pg_temp.get('org_free')),
  'Plans. Free allows 10 invoices a month', '%10 invoices a month%');
select pg_temp.ok((public.get_organization_plan(pg_temp.get('org_free')::uuid) ->> 'quotes_this_month')::int = 10,
  'Plans. Usage this month is counted');
select pg_temp.throws(
  format($q$select * from public.create_invitation(%L, 'x@test.meridian', 'member')$q$, pg_temp.get('org_free')),
  'Plans. Free is for one person', '%one person%');
select pg_temp.ok(public.get_insights(pg_temp.get('org_free')::uuid) is null,
  'Plans. Insights are not on Free');

-- Businesses that existed before plans launched keep early access for 30 days.
reset role;
update public.organizations set created_at = (select started_at from private.plan_launch) - interval '1 day'
 where id = pg_temp.get('org_free')::uuid;
select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
select pg_temp.ok(pg_temp.affected(
  format($q$insert into public.quotes (organization_id, title, customer_name) values (%L, 'Early bird', 'Customer')$q$, pg_temp.get('org_free'))) = 1
  and (public.get_organization_plan(pg_temp.get('org_free')::uuid) ->> 'early_access_until') is not null
  and (public.get_organization_plan(pg_temp.get('org_free')::uuid) ->> 'document_limit') is null,
  'Plans. Existing businesses keep early access for 30 days');
reset role;
update private.plan_launch set started_at = now() - interval '31 days';
update public.organizations set created_at = now() - interval '40 days' where id = pg_temp.get('org_free')::uuid;
select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
select pg_temp.throws(
  format($q$insert into public.quotes (organization_id, title, customer_name) values (%L, 'Too late', 'Customer')$q$, pg_temp.get('org_free')),
  'Plans. Early access ends after 30 days', '%10 quotes a month%');
reset role;
update private.plan_launch set started_at = now();
update public.organizations set created_at = now() where id = pg_temp.get('org_free')::uuid;
delete from public.quotes where organization_id = pg_temp.get('org_free')::uuid and title = 'Early bird';

-- Last month's documents don't count.
reset role;
update public.quotes set created_at = now() - interval '40 days' where organization_id = pg_temp.get('org_free')::uuid;
select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
select pg_temp.ok(pg_temp.affected(
  format($q$insert into public.quotes (organization_id, title, customer_name) values (%L, 'New month', 'Customer')$q$, pg_temp.get('org_free'))) = 1,
  'Plans. The quote allowance starts again each month');

-- Pro: unlimited documents, three people.
reset role;
insert into public.organization_billing (organization_id, plan, status, current_period_end, stripe_customer_id, stripe_subscription_id)
values (pg_temp.get('org_free')::uuid, 'pro', 'active', now() + interval '1 month', 'cus_Test1', 'sub_Test1');
select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
select pg_temp.ok(pg_temp.affected(
  format($q$insert into public.invoices (organization_id, title, customer_name) values (%L, 'Eleventh', 'Customer')$q$, pg_temp.get('org_free'))) = 1,
  'Plans. Pro has no monthly limit');
select pg_temp.put('pro_inv1', (select token from public.create_invitation(pg_temp.get('org_free')::uuid, 'p1@test.meridian', 'member')));
select pg_temp.put('pro_inv2', (select token from public.create_invitation(pg_temp.get('org_free')::uuid, 'p2@test.meridian', 'member')));
select pg_temp.throws(
  format($q$select * from public.create_invitation(%L, 'p3@test.meridian', 'member')$q$, pg_temp.get('org_free')),
  'Plans. Pro includes 3 people, open invitations included', '%3 people%');
select pg_temp.ok((public.get_insights(pg_temp.get('org_free')::uuid) -> 'months') is not null
                  and (public.get_insights(pg_temp.get('org_free')::uuid) -> 'people') = 'null'::jsonb,
  'Plans. Pro has insights, without results per person');

-- Brand colour and payment link: only valid values, shown only on paid plans.
select pg_temp.throws(
  format($q$update public.organizations set brand_color = 'red' where id = %L$q$, pg_temp.get('org_free')),
  'Plans. A brand colour must be a hex colour', '%check constraint%');
select pg_temp.throws(
  format($q$update public.organizations set payment_link = 'javascript:alert(1)' where id = %L$q$, pg_temp.get('org_free')),
  'Plans. A payment link must be https', '%check constraint%');
update public.organizations set brand_color = '#0ea5e9', payment_link = 'https://buy.stripe.com/test_123'
 where id = pg_temp.get('org_free')::uuid;
reset role;
insert into public.invoice_items (organization_id, invoice_id, position, description, quantity, unit_price_minor, tax_rate_bp)
select organization_id, id, 1, 'Work', 1, 1000, 0 from public.invoices where organization_id = pg_temp.get('org_free')::uuid and title = 'Invoice 1';
update public.invoices set status = 'sent' where organization_id = pg_temp.get('org_free')::uuid and title = 'Invoice 1';
select pg_temp.put('pro_inv_key', (select public_key from public.invoices
  where organization_id = pg_temp.get('org_free')::uuid and title = 'Invoice 1'));
select pg_temp.put('pro_draft_key', (select public_key from public.invoices
  where organization_id = pg_temp.get('org_free')::uuid and title = 'Invoice 2'));
set local role anon;
select pg_temp.ok(
  (public.get_public_branding(pg_temp.get('pro_inv_key')) ->> 'brand_color') = '#0ea5e9'
  and (public.get_public_branding(pg_temp.get('pro_inv_key')) ->> 'payment_link') = 'https://buy.stripe.com/test_123'
  and (public.get_public_branding(pg_temp.get('pro_inv_key')) ->> 'sent_with')::boolean = false,
  'Plans. Pro invoices carry the brand colour and payment link');
select pg_temp.ok(public.get_public_branding(pg_temp.get('pro_draft_key')) is null,
  'Plans. Nothing is shown for a draft');
select pg_temp.throws($q$select public.get_organization_plan(gen_random_uuid())$q$,
  'Plans. Anonymous visitors cannot read plans', '%permission denied%');
select pg_temp.throws($q$select public.get_insights(gen_random_uuid())$q$,
  'Plans. Anonymous visitors cannot read insights', '%permission denied%');
reset role;

-- When a subscription ends (or lapses past three days' grace) the business is
-- back on Free, its people and documents kept.
update public.organization_billing set current_period_end = now() - interval '4 days'
 where organization_id = pg_temp.get('org_free')::uuid;
set local role anon;
select pg_temp.ok(
  (public.get_public_branding(pg_temp.get('pro_inv_key')) ->> 'sent_with')::boolean = true
  and (public.get_public_branding(pg_temp.get('pro_inv_key')) ->> 'payment_link') is null,
  'Plans. A lapsed subscription is back on Free');
reset role;
update private.plan_launch set started_at = null;
set local role anon;
select pg_temp.ok(
  (public.get_public_branding(pg_temp.get('pro_inv_key')) ->> 'brand_color') = '#0ea5e9'
  and (public.get_public_branding(pg_temp.get('pro_inv_key')) ->> 'payment_link') is not null
  and (public.get_public_branding(pg_temp.get('pro_inv_key')) ->> 'sent_with')::boolean = true,
  'Early access. Brand colour and payment link are on, and the Meridian line stays');
reset role;
update private.plan_launch set started_at = now();
update public.organization_billing set status = 'canceled', current_period_end = now() + interval '5 days'
 where organization_id = pg_temp.get('org_free')::uuid;
select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
select pg_temp.ok((public.get_organization_plan(pg_temp.get('org_free')::uuid) ->> 'plan') = 'free',
  'Plans. A canceled subscription is on Free');
-- The invitations sent on Pro can still be accepted only if there's room: none on Free.
select pg_temp.ok((select count(*) from public.organization_invitations
                    where organization_id = pg_temp.get('org_free')::uuid and revoked_at is null) = 2,
  'Plans. Open invitations are kept when a plan ends');
reset role;

-- Team: results per person.
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.ok(jsonb_typeof(public.get_insights(pg_temp.get('org_a')::uuid) -> 'people') = 'array',
  'Plans. Team has results per person');
select pg_temp.login('99999999-0000-4000-8000-000000000007');
select pg_temp.ok(public.get_insights(pg_temp.get('org_a')::uuid) is null,
  'Plans. Outsiders get no insights');
reset role;

-- =============================================================================
-- Team: assigning leads
-- =============================================================================
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
insert into public.leads (organization_id, name, email, source)
values (pg_temp.get('org_a')::uuid, 'Assign Me', 'assign@test.meridian', 'manual');
select pg_temp.put('lead_assign', (select id::text from public.leads where organization_id = pg_temp.get('org_a')::uuid and name = 'Assign Me'));
select pg_temp.ok(pg_temp.affected(format(
  $q$update public.leads set assigned_to = 'dddddddd-0000-4000-8000-000000000004' where id = %L$q$, pg_temp.get('lead_assign'))) = 1,
  'Team. A lead can be given to someone in the business');
select pg_temp.ok(exists (select 1 from public.audit_logs where action = 'lead.assigned' and entity_id = pg_temp.get('lead_assign')::uuid),
  'Team. Assigning is in the activity log');
select pg_temp.throws(format(
  $q$update public.leads set assigned_to = '99999999-0000-4000-8000-000000000007' where id = %L$q$, pg_temp.get('lead_assign')),
  'Team. A lead cannot be given to an outsider', '%someone in this business%');
select pg_temp.login('cccccccc-0000-4000-8000-000000000003');
select pg_temp.ok(pg_temp.affected(format(
  $q$update public.leads set assigned_to = null where id = %L$q$, pg_temp.get('lead_assign'))) = 0,
  'Team. Viewers cannot reassign leads');
select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
insert into public.leads (organization_id, name, email, source)
values (pg_temp.get('org_free')::uuid, 'Free Lead', 'free@test.meridian', 'manual');
select pg_temp.throws(format(
  $q$update public.leads set assigned_to = 'bbbbbbbb-0000-4000-8000-000000000002' where organization_id = %L and name = 'Free Lead'$q$, pg_temp.get('org_free')),
  'Team. Assigning is part of Team', '%part of team%');
reset role;
delete from public.organization_memberships
 where organization_id = pg_temp.get('org_a')::uuid and user_id = 'dddddddd-0000-4000-8000-000000000004';
select pg_temp.ok((select assigned_to is null from public.leads where id = pg_temp.get('lead_assign')::uuid),
  'Team. Someone who leaves loses their leads');
insert into public.organization_memberships (organization_id, user_id, role)
values (pg_temp.get('org_a')::uuid, 'dddddddd-0000-4000-8000-000000000004', 'member');

-- =============================================================================
-- Repeat invoices
-- =============================================================================
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
insert into public.invoices (organization_id, title, customer_name) values (pg_temp.get('org_a')::uuid, 'Monthly care', 'Café');
select pg_temp.put('inv_repeat', (select id::text from public.invoices where organization_id = pg_temp.get('org_a')::uuid and title = 'Monthly care'));
insert into public.invoice_items (organization_id, invoice_id, position, description, quantity, unit_price_minor, tax_rate_bp)
values (pg_temp.get('org_a')::uuid, pg_temp.get('inv_repeat')::uuid, 1, 'Garden care', 1, 9000, 2100),
       (pg_temp.get('org_a')::uuid, pg_temp.get('inv_repeat')::uuid, 2, 'Green waste', 1, 1500, 2100);
select pg_temp.throws(format(
  $q$insert into public.invoice_schedules (organization_id, invoice_id, every_months, start_date) values (%L, %L, 1, current_date - 10)$q$,
  pg_temp.get('org_a'), pg_temp.get('inv_repeat')),
  'Repeat. The first date cannot be in the past', '%next year%');
insert into public.invoice_schedules (organization_id, invoice_id, every_months, start_date)
values (pg_temp.get('org_a')::uuid, pg_temp.get('inv_repeat')::uuid, 1, (now() at time zone 'Europe/Amsterdam')::date);
select pg_temp.throws(format(
  $q$update public.invoice_schedules set runs = 5, next_date = '2099-01-01' where invoice_id = %L$q$, pg_temp.get('inv_repeat')),
  'Repeat. People cannot move the schedule''s bookkeeping', '%permission denied%');
select pg_temp.login('cccccccc-0000-4000-8000-000000000003');
select pg_temp.ok(public.run_invoice_schedules(pg_temp.get('org_a')::uuid) = 0,
  'Repeat. A viewer''s visit makes no copies');
select pg_temp.login('dddddddd-0000-4000-8000-000000000004');
select pg_temp.ok(public.run_invoice_schedules(pg_temp.get('org_a')::uuid) = 1,
  'Repeat. A due invoice is copied when someone opens the business');
select pg_temp.ok(
  (select count(*) from public.invoices where organization_id = pg_temp.get('org_a')::uuid and title = 'Monthly care' and status = 'draft') = 2
  and (select count(*) from public.invoice_items it
         join public.invoice_schedules s on s.last_invoice_id = it.invoice_id
        where s.invoice_id = pg_temp.get('inv_repeat')::uuid) = 2,
  'Repeat. The copy is a draft with the same lines');
select pg_temp.ok(public.run_invoice_schedules(pg_temp.get('org_a')::uuid) = 0
                  and (select next_date > (now() at time zone 'Europe/Amsterdam')::date from public.invoice_schedules where invoice_id = pg_temp.get('inv_repeat')::uuid),
  'Repeat. Only one copy per date');
select pg_temp.login('99999999-0000-4000-8000-000000000007');
select pg_temp.ok((select count(*) from public.invoice_schedules) = 0 and public.run_invoice_schedules(pg_temp.get('org_a')::uuid) = 0,
  'Repeat. Outsiders see and run nothing');
select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
select pg_temp.throws(format(
  $q$insert into public.invoice_schedules (organization_id, invoice_id, every_months, start_date)
     select organization_id, id, 1, current_date + 1 from public.invoices where organization_id = %L and title = 'Invoice 3'$q$, pg_temp.get('org_free')),
  'Repeat. Repeat invoices are part of Pro', '%part of pro%');
set local role anon;
select pg_temp.throws(format($q$select public.run_invoice_schedules(%L)$q$, pg_temp.get('org_a')),
  'Repeat. Anonymous visitors cannot run schedules', '%permission denied%');
reset role;

-- =============================================================================
-- Invite a business
-- =============================================================================
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.put('ref_code', public.get_referrals(pg_temp.get('org_a')::uuid) ->> 'code');
select pg_temp.ok(pg_temp.get('ref_code') ~ '^[a-hjkmnp-z2-9]{8}$'
                  and (public.get_referrals(pg_temp.get('org_a')::uuid) ->> 'code') = pg_temp.get('ref_code')
                  and (public.get_referrals(pg_temp.get('org_a')::uuid) ->> 'total')::int = 0,
  'Invite. A business gets one link that stays the same');
select pg_temp.throws($q$select count(*) from private.referrals$q$,
  'Invite. Nobody reads the invite records directly', '%permission denied%');
select pg_temp.login('99999999-0000-4000-8000-000000000007');
select pg_temp.ok(public.get_referrals(pg_temp.get('org_a')::uuid) is null,
  'Invite. Outsiders see no one''s invites');
reset role;
select pg_temp.put('org_a_name', (select name from public.organizations where id = pg_temp.get('org_a')::uuid));
set local role anon;
select pg_temp.ok(public.get_referral_invite(pg_temp.get('ref_code')) = pg_temp.get('org_a_name')
                  and public.get_referral_invite('not a code') is null
                  and public.get_referral_invite(null) is null,
  'Invite. The link shows only the inviting business''s name');
select pg_temp.throws(format($q$select public.get_referrals(%L)$q$, pg_temp.get('org_a')),
  'Invite. Anonymous visitors cannot list invites', '%permission denied%');
reset role;

-- Someone who signed up through the link builds a business: it's recorded
-- once per person. Members of the inviting business and unknown codes don't count.
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('77777777-0000-4000-8000-000000000011', 'r1@test.meridian', now(), jsonb_build_object('display_name', 'Rita', 'ref', pg_temp.get('ref_code'))),
  ('77777777-0000-4000-8000-000000000012', 'r2@test.meridian', now(), '{"ref":"zzzzzzzz"}');
update auth.users set raw_user_meta_data = raw_user_meta_data || jsonb_build_object('ref', pg_temp.get('ref_code'))
 where id = 'dddddddd-0000-4000-8000-000000000004';
select pg_temp.login('77777777-0000-4000-8000-000000000011');
select pg_temp.put('org_ref', public.create_organization('Rita''s Gardens', 'EUR', 'Europe/Lisbon')::text);
select public.create_organization('Rita Two', 'EUR', 'Europe/Lisbon');
select pg_temp.login('77777777-0000-4000-8000-000000000012');
select public.create_organization('Unknown Code Co', 'EUR', 'Europe/Lisbon');
select pg_temp.login('dddddddd-0000-4000-8000-000000000004');
select public.create_organization('Side Business', 'EUR', 'Europe/Lisbon');
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.ok((public.get_referrals(pg_temp.get('org_a')::uuid) ->> 'total')::int = 1
                  and (public.get_referrals(pg_temp.get('org_a')::uuid) -> 'joined' -> 0 ->> 'name') = 'Rita''s Gardens'
                  and not (public.get_referrals(pg_temp.get('org_a')::uuid) -> 'joined' -> 0 ->> 'counts')::boolean
                  and (public.get_referrals(pg_temp.get('org_a')::uuid) ->> 'months')::int = 0,
  'Invite. A business built through the link shows up, once per person, and not for members');

-- It counts once the invited business sends its first quote.
select pg_temp.login('77777777-0000-4000-8000-000000000011');
insert into public.quotes (organization_id, title, customer_name) values (pg_temp.get('org_ref')::uuid, 'Hedge', 'Customer');
insert into public.quote_items (organization_id, quote_id, position, description, quantity, unit_price_minor, tax_rate_bp)
select organization_id, id, 0, 'Work', 1, 1000, 0 from public.quotes where organization_id = pg_temp.get('org_ref')::uuid;
update public.quotes set status = 'sent' where organization_id = pg_temp.get('org_ref')::uuid;
select pg_temp.ok(public.get_referrals(pg_temp.get('org_a')::uuid) is null,
  'Invite. The invited business cannot see the inviter''s list');
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.ok((public.get_referrals(pg_temp.get('org_a')::uuid) -> 'joined' -> 0 ->> 'counts')::boolean
                  and (public.get_referrals(pg_temp.get('org_a')::uuid) ->> 'months')::int = 1,
  'Invite. It counts once their first quote is sent');
reset role;

-- After paid plans start, each one that counts adds a month of early access.
update private.plan_launch set started_at = now() - interval '45 days';
update public.organizations set created_at = now() - interval '50 days'
 where id in (pg_temp.get('org_a')::uuid, pg_temp.get('org_b')::uuid);
select pg_temp.ok(private.early_access_until(pg_temp.get('org_a')::uuid) > now()
                  and private.early_access_until(pg_temp.get('org_b')::uuid) is null,
  'Invite. Each business that counts adds a month of early access');
update private.plan_launch set started_at = now();
update public.organizations set created_at = now()
 where id in (pg_temp.get('org_a')::uuid, pg_temp.get('org_b')::uuid);

-- =============================================================================
-- Part payments and deposits
-- =============================================================================
select pg_temp.login('dddddddd-0000-4000-8000-000000000004');
insert into public.quotes (organization_id, title, customer_name) values (pg_temp.get('org_a')::uuid, 'Deposit job', 'Customer');
select pg_temp.put('q_dep', (select id::text from public.quotes where organization_id = pg_temp.get('org_a')::uuid and title = 'Deposit job'));
insert into public.quote_items (organization_id, quote_id, position, description, quantity, unit_price_minor, tax_rate_bp)
values (pg_temp.get('org_a')::uuid, pg_temp.get('q_dep')::uuid, 0, 'Work', 1, 100000, 0);
update public.quotes set deposit_percent = 30 where id = pg_temp.get('q_dep')::uuid;
select pg_temp.throws(format($q$update public.quotes set deposit_percent = 100 where id = %L$q$, pg_temp.get('q_dep')),
  'Deposits. A deposit is less than the whole amount', '%check constraint%');
update public.quotes set status = 'sent' where id = pg_temp.get('q_dep')::uuid;
select pg_temp.throws(format($q$update public.quotes set deposit_percent = 50 where id = %L$q$, pg_temp.get('q_dep')),
  'Deposits. A sent quote''s deposit is locked', '%locked%');
select pg_temp.put('inv_dep', public.create_invoice_from_quote(pg_temp.get('q_dep')::uuid)::text);
select pg_temp.ok((select deposit_percent from public.invoices where id = pg_temp.get('inv_dep')::uuid) = 30,
  'Deposits. An invoice made from the quote keeps its deposit');
select pg_temp.throws(format(
  $q$insert into public.invoice_payments (organization_id, invoice_id, amount_minor, paid_on) values (%L, %L, 1000, current_date)$q$,
  pg_temp.get('org_a'), pg_temp.get('inv_dep')),
  'Payments. A draft cannot take payments', '%sent, unpaid%');
update public.invoices set status = 'sent' where id = pg_temp.get('inv_dep')::uuid;
insert into public.invoice_payments (organization_id, invoice_id, amount_minor, paid_on, method)
values (pg_temp.get('org_a')::uuid, pg_temp.get('inv_dep')::uuid, 30000, current_date - 1, 'bank');
select pg_temp.ok((select paid_minor = 30000 and status = 'sent' from public.invoices where id = pg_temp.get('inv_dep')::uuid),
  'Payments. A part payment is counted and the invoice stays unpaid');
select pg_temp.throws(format(
  $q$insert into public.invoice_payments (organization_id, invoice_id, amount_minor, paid_on) values (%L, %L, 80000, current_date)$q$,
  pg_temp.get('org_a'), pg_temp.get('inv_dep')),
  'Payments. No more than what is still owed', '%more than what is still owed%');
select pg_temp.throws(format(
  $q$insert into public.invoice_payments (organization_id, invoice_id, amount_minor, paid_on) values (%L, %L, 100, current_date + 5)$q$,
  pg_temp.get('org_a'), pg_temp.get('inv_dep')),
  'Payments. Not in the future', '%future%');
select pg_temp.throws(format($q$update public.invoices set status = 'void' where id = %L$q$, pg_temp.get('inv_dep')),
  'Payments. An invoice with payments cannot be voided', '%has payments%');
select pg_temp.throws(format($q$update public.invoices set status = 'draft' where id = %L$q$, pg_temp.get('inv_dep')),
  'Payments. An invoice with payments cannot go back to draft', '%has payments%');
select pg_temp.throws(format($q$update public.invoices set paid_minor = 0 where id = %L$q$, pg_temp.get('inv_dep')),
  'Payments. Nobody sets the paid amount by hand', '%permission denied%');
select pg_temp.login('cccccccc-0000-4000-8000-000000000003');
select pg_temp.throws(format(
  $q$insert into public.invoice_payments (organization_id, invoice_id, amount_minor, paid_on) values (%L, %L, 100, current_date)$q$,
  pg_temp.get('org_a'), pg_temp.get('inv_dep')),
  'Payments. Viewers cannot record payments', '%row-level security%');
select pg_temp.ok((select count(*) from public.invoice_payments where invoice_id = pg_temp.get('inv_dep')::uuid) = 1,
  'Payments. Viewers see the payments');
select pg_temp.login('99999999-0000-4000-8000-000000000007');
select pg_temp.ok((select count(*) from public.invoice_payments where invoice_id = pg_temp.get('inv_dep')::uuid) = 0,
  'Payments. Outsiders see no payments');
select pg_temp.throws(format(
  $q$insert into public.invoice_payments (organization_id, invoice_id, amount_minor, paid_on) values (%L, %L, 100, current_date)$q$,
  pg_temp.get('org_a'), pg_temp.get('inv_dep')),
  'Payments. Outsiders cannot record payments', '%row-level security%');
select pg_temp.throws(format($q$select public.settle_invoice(%L)$q$, pg_temp.get('inv_dep')),
  'Payments. Outsiders cannot settle an invoice', '%permission%');
select pg_temp.login('dddddddd-0000-4000-8000-000000000004');
select pg_temp.put('settled', public.settle_invoice(pg_temp.get('inv_dep')::uuid, 'cash')::text);
select pg_temp.ok(pg_temp.get('settled') = '70000'
                  and (select paid_minor = 100000 and status = 'paid' and paid_at is not null
                         from public.invoices where id = pg_temp.get('inv_dep')::uuid),
  'Payments. Paid in full records the rest and marks it paid');
select pg_temp.throws(format($q$update public.invoices set status = 'sent' where id = %L$q$, pg_temp.get('inv_dep')),
  'Payments. Paid by payments stays paid until one is removed', '%has payments%');
reset role;
select pg_temp.put('inv_dep_key', (select public_key from public.invoices where id = pg_temp.get('inv_dep')::uuid));
select pg_temp.put('q_dep_key', (select public_key from public.quotes where id = pg_temp.get('q_dep')::uuid));
set local role anon;
select pg_temp.ok(jsonb_array_length(public.get_public_balance(pg_temp.get('inv_dep_key')) -> 'payments') = 2
                  and (public.get_public_balance(pg_temp.get('inv_dep_key')) ->> 'deposit_percent')::int = 30
                  and (public.get_public_balance(pg_temp.get('q_dep_key')) ->> 'deposit_percent')::int = 30
                  and public.get_public_balance('0123456789abcdef0123456789abcdef') is null,
  'Payments. The customer sees the deposit and what they paid');
reset role;
select pg_temp.login('dddddddd-0000-4000-8000-000000000004');
delete from public.invoice_payments where invoice_id = pg_temp.get('inv_dep')::uuid and amount_minor = 70000;
select pg_temp.ok((select paid_minor = 30000 and status = 'sent' and paid_at is null
                     from public.invoices where id = pg_temp.get('inv_dep')::uuid),
  'Payments. Removing a payment makes the invoice unpaid again');
select pg_temp.ok((select unpaid_total_minor from public.invoice_summary(pg_temp.get('org_a')::uuid))
                  = (select coalesce(sum(total_minor - paid_minor), 0) from public.invoices i
                      join public.organizations o on o.id = i.organization_id
                     where i.organization_id = pg_temp.get('org_a')::uuid and i.status = 'sent' and i.currency_code = o.currency_code),
  'Payments. What is still owed leaves out what was paid');
select pg_temp.ok((public.get_insights(pg_temp.get('org_a')::uuid) -> 'months' -> 11 ->> 'paid_minor')::bigint >= 30000
                  or extract(day from current_date) = 1,
  'Payments. Insights count part payments as money received');
reset role;
select pg_temp.ok((select count(*) from public.audit_logs
                    where entity_id = pg_temp.get('inv_dep')::uuid and action in ('invoice.payment_recorded', 'invoice.payment_removed')) = 3,
  'Payments. Payments are in the activity log');

-- =============================================================================
-- Credit notes
-- =============================================================================
select pg_temp.login('dddddddd-0000-4000-8000-000000000004');
insert into public.invoices (organization_id, title, customer_name) values (pg_temp.get('org_a')::uuid, 'Credit job', 'Customer');
select pg_temp.put('inv_cr', (select id::text from public.invoices where organization_id = pg_temp.get('org_a')::uuid and title = 'Credit job'));
insert into public.invoice_items (organization_id, invoice_id, position, description, quantity, unit_price_minor, tax_rate_bp)
values (pg_temp.get('org_a')::uuid, pg_temp.get('inv_cr')::uuid, 0, 'Work', 1, 40000, 2100),
       (pg_temp.get('org_a')::uuid, pg_temp.get('inv_cr')::uuid, 1, 'Materials', 1, 10000, 2100);
select pg_temp.throws(format($q$select public.create_credit_note(%L)$q$, pg_temp.get('inv_cr')),
  'Credit notes. Only for sent invoices', '%for sent invoices%');
update public.invoices set status = 'sent' where id = pg_temp.get('inv_cr')::uuid;
select pg_temp.throws(format($q$update public.invoices set status = 'issued' where id = %L$q$, pg_temp.get('inv_cr')),
  'Credit notes. An invoice is sent, not issued', '%not available%');
select pg_temp.throws(format(
  $q$insert into public.invoices (organization_id, title, customer_name, credit_for) values (%L, 'Fake', 'X', %L)$q$,
  pg_temp.get('org_a'), pg_temp.get('inv_cr')),
  'Credit notes. Only made from an invoice, not by hand', '%permission denied%');
select pg_temp.put('cn1', public.create_credit_note(pg_temp.get('inv_cr')::uuid)::text);
select pg_temp.ok((select status = 'draft' and number is null and credit_for = pg_temp.get('inv_cr')::uuid and total_minor = 60500
                     from public.invoices where id = pg_temp.get('cn1')::uuid),
  'Credit notes. Start as a draft copy of the invoice');
select pg_temp.throws(format($q$update public.invoices set status = 'sent' where id = %L$q$, pg_temp.get('cn1')),
  'Credit notes. A credit note is issued, not sent', '%not available%');
delete from public.invoice_items where invoice_id = pg_temp.get('cn1')::uuid and description = 'Work';
update public.invoices set status = 'issued' where id = pg_temp.get('cn1')::uuid;
select pg_temp.ok((select number is not null and issue_date is not null and due_date is null
                     from public.invoices where id = pg_temp.get('cn1')::uuid)
                  and (select credited_minor = 12100 and status = 'sent' from public.invoices where id = pg_temp.get('inv_cr')::uuid),
  'Credit notes. Issuing numbers it and lowers what is owed');
select pg_temp.throws(format($q$update public.invoices set status = 'paid' where id = %L$q$, pg_temp.get('cn1')),
  'Credit notes. A credit note is never paid', '%not available%');
select pg_temp.ok((select unpaid_total_minor from public.invoice_summary(pg_temp.get('org_a')::uuid))
                  = (select coalesce(sum(total_minor - paid_minor - credited_minor), 0) from public.invoices i
                      join public.organizations o on o.id = i.organization_id
                     where i.organization_id = pg_temp.get('org_a')::uuid and i.status = 'sent' and i.currency_code = o.currency_code),
  'Credit notes. What is owed leaves out what was credited');
select pg_temp.throws(format(
  $q$insert into public.invoice_payments (organization_id, invoice_id, amount_minor, paid_on) values (%L, %L, 60000, current_date)$q$,
  pg_temp.get('org_a'), pg_temp.get('inv_cr')),
  'Credit notes. Payments stop at what is still owed', '%more than what is still owed%');
select pg_temp.throws(format($q$update public.invoices set status = 'void' where id = %L$q$, pg_temp.get('inv_cr')),
  'Credit notes. A credited invoice cannot be voided', '%credit notes%');
select pg_temp.put('cn2', public.create_credit_note(pg_temp.get('inv_cr')::uuid)::text);
select pg_temp.ok((select count(*) from public.invoice_items where invoice_id = pg_temp.get('cn2')::uuid) = 0,
  'Credit notes. After a part credit, the next one starts empty');
insert into public.invoice_items (organization_id, invoice_id, position, description, quantity, unit_price_minor, tax_rate_bp)
values (pg_temp.get('org_a')::uuid, pg_temp.get('cn2')::uuid, 0, 'The rest', 1, 50000, 0);
select pg_temp.throws(format($q$update public.invoices set status = 'issued' where id = %L$q$, pg_temp.get('cn2')),
  'Credit notes. No more than what is left to credit', '%left to credit%');
update public.invoice_items set unit_price_minor = 48400 where invoice_id = pg_temp.get('cn2')::uuid;
select pg_temp.put('received_before', (public.get_insights(pg_temp.get('org_a')::uuid) -> 'months' -> 11 ->> 'paid_minor'));
update public.invoices set status = 'issued' where id = pg_temp.get('cn2')::uuid;
select pg_temp.ok((select credited_minor = 60500 and status = 'paid' from public.invoices where id = pg_temp.get('inv_cr')::uuid),
  'Credit notes. Credited in full settles the invoice');
select pg_temp.ok((public.get_insights(pg_temp.get('org_a')::uuid) -> 'months' -> 11 ->> 'paid_minor') = pg_temp.get('received_before'),
  'Credit notes. A credit is not money received');
select pg_temp.throws(format($q$select public.create_credit_note(%L)$q$, pg_temp.get('inv_cr')),
  'Credit notes. Nothing left to credit', '%credited in full%');
select pg_temp.throws(format($q$update public.invoices set status = 'sent' where id = %L$q$, pg_temp.get('inv_cr')),
  'Credit notes. A credited invoice stays settled', '%credit notes%');
update public.invoices set status = 'void' where id = pg_temp.get('cn2')::uuid;
select pg_temp.ok((select credited_minor = 12100 and status = 'sent' from public.invoices where id = pg_temp.get('inv_cr')::uuid),
  'Credit notes. Voiding one reopens the invoice');
select pg_temp.login('cccccccc-0000-4000-8000-000000000003');
select pg_temp.throws(format($q$select public.create_credit_note(%L)$q$, pg_temp.get('inv_cr')),
  'Credit notes. Viewers cannot make them', '%permission%');
select pg_temp.login('99999999-0000-4000-8000-000000000007');
select pg_temp.throws(format($q$select public.create_credit_note(%L)$q$, pg_temp.get('inv_cr')),
  'Credit notes. Outsiders cannot make them', '%permission%');
reset role;
select pg_temp.put('cn1_key', (select public_key from public.invoices where id = pg_temp.get('cn1')::uuid));
select pg_temp.put('inv_cr_number', (select number::text from public.invoices where id = pg_temp.get('inv_cr')::uuid));
set local role anon;
select pg_temp.ok((public.get_public_balance(pg_temp.get('cn1_key')) ->> 'credit_for') = pg_temp.get('inv_cr_number'),
  'Credit notes. The customer sees which invoice it corrects');
reset role;

-- =============================================================================
-- Expenses
-- =============================================================================
select pg_temp.login('dddddddd-0000-4000-8000-000000000004');
insert into public.expenses (organization_id, spent_on, supplier, category, amount_minor, tax_minor)
values (pg_temp.get('org_a')::uuid, current_date - 3, '  Tile Depot ', 'materials', 12100, 2100);
select pg_temp.put('exp1', (select id::text from public.expenses where organization_id = pg_temp.get('org_a')::uuid and supplier = 'Tile Depot'));
select pg_temp.ok((select currency_code = (select currency_code from public.organizations where id = pg_temp.get('org_a')::uuid)
                          and created_by = 'dddddddd-0000-4000-8000-000000000004'::uuid and not has_receipt
                     from public.expenses where id = pg_temp.get('exp1')::uuid),
  'Expenses. Recorded in the business''s currency, by whoever added it');
select pg_temp.throws(format(
  $q$insert into public.expenses (organization_id, spent_on, supplier, amount_minor, tax_minor) values (%L, current_date, 'X', 100, 200)$q$,
  pg_temp.get('org_a')),
  'Expenses. VAT is part of the amount', '%check constraint%');
select pg_temp.throws(format(
  $q$insert into public.expenses (organization_id, spent_on, supplier, amount_minor) values (%L, current_date + 3, 'X', 100)$q$,
  pg_temp.get('org_a')),
  'Expenses. Not in the future', '%future%');
select pg_temp.throws(format(
  $q$insert into public.expenses (organization_id, spent_on, supplier, amount_minor, currency_code) values (%L, current_date, 'X', 100, 'USD')$q$,
  pg_temp.get('org_a')),
  'Expenses. The currency is the business''s own', '%permission denied%');
insert into public.expense_receipts (expense_id, organization_id, image)
values (pg_temp.get('exp1')::uuid, pg_temp.get('org_a')::uuid, 'data:image/webp;base64,UklGRg==');
select pg_temp.ok((select has_receipt from public.expenses where id = pg_temp.get('exp1')::uuid),
  'Expenses. A receipt photo can be added');
select pg_temp.throws(format(
  $q$insert into public.expense_receipts (expense_id, organization_id, image) values (%L, %L, 'data:image/svg+xml;base64,PHN2Zz4=')$q$,
  pg_temp.get('exp1'), pg_temp.get('org_a')),
  'Expenses. Receipts are only plain images', '%check constraint%');
select pg_temp.throws(format($q$update public.expenses set has_receipt = false where id = %L$q$, pg_temp.get('exp1')),
  'Expenses. Nobody sets the receipt flag by hand', '%permission denied%');
select pg_temp.login('cccccccc-0000-4000-8000-000000000003');
select pg_temp.ok((select count(*) from public.expenses where id = pg_temp.get('exp1')::uuid) = 1
                  and (select count(*) from public.expense_receipts where expense_id = pg_temp.get('exp1')::uuid) = 1,
  'Expenses. Viewers see expenses and receipts');
select pg_temp.throws(format(
  $q$insert into public.expenses (organization_id, spent_on, supplier, amount_minor) values (%L, current_date, 'X', 100)$q$,
  pg_temp.get('org_a')),
  'Expenses. Viewers cannot add expenses', '%row-level security%');
select pg_temp.ok(pg_temp.affected(format($q$delete from public.expenses where id = %L$q$, pg_temp.get('exp1'))) = 0,
  'Expenses. Viewers cannot delete expenses');
select pg_temp.login('99999999-0000-4000-8000-000000000007');
select pg_temp.ok((select count(*) from public.expenses where id = pg_temp.get('exp1')::uuid) = 0
                  and (select count(*) from public.expense_receipts where expense_id = pg_temp.get('exp1')::uuid) = 0,
  'Expenses. Outsiders see no expenses or receipts');
select pg_temp.throws(format(
  $q$insert into public.expenses (organization_id, spent_on, supplier, amount_minor) values (%L, current_date, 'X', 100)$q$,
  pg_temp.get('org_a')),
  'Expenses. Outsiders cannot add expenses', '%row-level security%');
select pg_temp.login('dddddddd-0000-4000-8000-000000000004');
delete from public.expense_receipts where expense_id = pg_temp.get('exp1')::uuid;
select pg_temp.ok((select not has_receipt from public.expenses where id = pg_temp.get('exp1')::uuid),
  'Expenses. Removing the receipt is noted');
update public.expenses set amount_minor = 24200, tax_minor = 4200 where id = pg_temp.get('exp1')::uuid;
select pg_temp.ok((select amount_minor = 24200 from public.expenses where id = pg_temp.get('exp1')::uuid),
  'Expenses. Members can correct an expense');
reset role;
select pg_temp.ok((select count(*) from public.audit_logs where entity_id = pg_temp.get('exp1')::uuid and action = 'expense.created') = 1,
  'Expenses. Adding one is in the activity log');

-- =============================================================================
-- Quote options and optional extras
-- =============================================================================
select pg_temp.login('dddddddd-0000-4000-8000-000000000004');
insert into public.quotes (organization_id, title, customer_name) values (pg_temp.get('org_a')::uuid, 'Options job', 'Customer');
select pg_temp.put('q_opt', (select id::text from public.quotes where organization_id = pg_temp.get('org_a')::uuid and title = 'Options job'));
insert into public.quote_items (organization_id, quote_id, position, description, quantity, unit_price_minor, tax_rate_bp, package, optional)
values (pg_temp.get('org_a')::uuid, pg_temp.get('q_opt')::uuid, 0, 'Call-out', 1, 5000, 0, null, false),
       (pg_temp.get('org_a')::uuid, pg_temp.get('q_opt')::uuid, 1, 'Basic tiles', 1, 100000, 0, 1, false),
       (pg_temp.get('org_a')::uuid, pg_temp.get('q_opt')::uuid, 2, 'Premium tiles', 1, 200000, 0, 2, false),
       (pg_temp.get('org_a')::uuid, pg_temp.get('q_opt')::uuid, 3, 'Sealant', 1, 3000, 0, null, true),
       (pg_temp.get('org_a')::uuid, pg_temp.get('q_opt')::uuid, 4, 'Premium grout', 1, 7000, 0, 2, true);
select pg_temp.put('q_opt_sealant', (select id::text from public.quote_items where quote_id = pg_temp.get('q_opt')::uuid and description = 'Sealant'));
select pg_temp.put('q_opt_grout', (select id::text from public.quote_items where quote_id = pg_temp.get('q_opt')::uuid and description = 'Premium grout'));
select pg_temp.ok((select total_minor = 5000 + 100000 + 200000 from public.quotes where id = pg_temp.get('q_opt')::uuid),
  'Quote options. Without packages every line counts, extras don''t');
update public.quotes set package_names = array[' Good ', 'Better'], recommended_package = 2 where id = pg_temp.get('q_opt')::uuid;
select pg_temp.ok((select total_minor = 5000 + 200000 and package_names = array['Good', 'Better'] from public.quotes where id = pg_temp.get('q_opt')::uuid),
  'Quote options. The total follows the recommended package');
select pg_temp.throws(format($q$update public.quotes set package_names = array['Only one'] where id = %L$q$, pg_temp.get('q_opt')),
  'Quote options. Two or three named options', '%two or three%');
select pg_temp.throws(format($q$update public.quotes set chosen_extras = array[%L]::uuid[] where id = %L$q$, pg_temp.get('q_opt_sealant'), pg_temp.get('q_opt')),
  'Quote options. Only the customer chooses extras', '%permission denied%');
select pg_temp.login('cccccccc-0000-4000-8000-000000000003');
select pg_temp.ok(pg_temp.affected(format($q$update public.quotes set recommended_package = 1 where id = %L$q$, pg_temp.get('q_opt'))) = 0,
  'Quote options. Viewers cannot change the offer');
select pg_temp.login('dddddddd-0000-4000-8000-000000000004');
update public.quotes set status = 'sent' where id = pg_temp.get('q_opt')::uuid;
select pg_temp.throws(format($q$update public.quotes set recommended_package = 1 where id = %L$q$, pg_temp.get('q_opt')),
  'Quote options. Locked once sent', '%locked%');
reset role;
select pg_temp.put('q_opt_key', (select public_key from public.quotes where id = pg_temp.get('q_opt')::uuid));
set local role anon;
select pg_temp.ok(jsonb_array_length(public.get_public_quote(pg_temp.get('q_opt_key')) -> 'package_names') = 2
                  and (select count(*) from jsonb_array_elements(public.get_public_quote(pg_temp.get('q_opt_key')) -> 'items') e
                        where (e ->> 'optional')::boolean) = 2,
  'Quote options. The customer sees the options and extras');
select pg_temp.throws(format($q$select public.answer_quote(%L, true, 'Ann', null, 3::smallint)$q$, pg_temp.get('q_opt_key')),
  'Quote options. Only offered options can be chosen', '%choose one of the options%');
select public.answer_quote(pg_temp.get('q_opt_key'), true, 'Ann', null, 1::smallint,
  array[pg_temp.get('q_opt_sealant'), pg_temp.get('q_opt_grout'), gen_random_uuid()::text]::uuid[]);
reset role;
select pg_temp.ok((select status = 'accepted' and chosen_package = 1
                          and chosen_extras = array[pg_temp.get('q_opt_sealant')::uuid]
                          and total_minor = 5000 + 100000 + 3000
                     from public.quotes where id = pg_temp.get('q_opt')::uuid),
  'Quote options. Accepting records the choice; extras from other options are ignored');
select pg_temp.login('dddddddd-0000-4000-8000-000000000004');
select pg_temp.put('inv_opt', public.create_invoice_from_quote(pg_temp.get('q_opt')::uuid)::text);
select pg_temp.ok((select count(*) = 3 and sum(subtotal_minor) = 108000 from public.invoice_items where invoice_id = pg_temp.get('inv_opt')::uuid),
  'Quote options. The invoice gets what was accepted');
update public.quotes set status = 'draft' where id = pg_temp.get('q_opt')::uuid;
select pg_temp.ok((select chosen_package is null and chosen_extras = '{}' and total_minor = 5000 + 200000
                     from public.quotes where id = pg_temp.get('q_opt')::uuid),
  'Quote options. Back to draft clears the choice');
update public.quotes set package_names = null where id = pg_temp.get('q_opt')::uuid;
select pg_temp.ok((select recommended_package is null and total_minor = 305000 from public.quotes where id = pg_temp.get('q_opt')::uuid),
  'Quote options. Removing options counts every line again');
reset role;

-- =============================================================================
-- Quote templates
-- =============================================================================
select pg_temp.login('dddddddd-0000-4000-8000-000000000004');
insert into public.quote_templates (organization_id, name, title, items)
values (pg_temp.get('org_a')::uuid, ' Bathroom ', 'Bathroom renovation',
        '[{"description": "Labour", "quantity": 8, "unit_price_minor": 4500, "tax_rate_bp": 2100}]');
select pg_temp.ok((select name = 'Bathroom' and created_by = 'dddddddd-0000-4000-8000-000000000004'::uuid
                     from public.quote_templates where organization_id = pg_temp.get('org_a')::uuid),
  'Quote templates. Members save templates');
select pg_temp.put('tpl1', (select id::text from public.quote_templates where organization_id = pg_temp.get('org_a')::uuid and name = 'Bathroom'));
select pg_temp.throws(format($q$insert into public.quote_templates (organization_id, name, title, items) values (%L, 'X', 'X', '{"a": 1}')$q$,
  pg_temp.get('org_a')),
  'Quote templates. Lines are a list', '%check constraint%');
select pg_temp.login('cccccccc-0000-4000-8000-000000000003');
select pg_temp.ok((select count(*) from public.quote_templates where id = pg_temp.get('tpl1')::uuid) = 1,
  'Quote templates. Viewers see them');
select pg_temp.ok(pg_temp.affected(format($q$delete from public.quote_templates where id = %L$q$, pg_temp.get('tpl1'))) = 0,
  'Quote templates. Viewers cannot delete them');
select pg_temp.login('99999999-0000-4000-8000-000000000007');
select pg_temp.ok((select count(*) from public.quote_templates where id = pg_temp.get('tpl1')::uuid) = 0,
  'Quote templates. Outsiders see none');
select pg_temp.throws(format($q$insert into public.quote_templates (organization_id, name, title) values (%L, 'X', 'X')$q$, pg_temp.get('org_a')),
  'Quote templates. Outsiders cannot add them', '%row-level security%');
select pg_temp.login('dddddddd-0000-4000-8000-000000000004');
select pg_temp.ok(pg_temp.affected(format($q$delete from public.quote_templates where id = %L$q$, pg_temp.get('tpl1'))) = 1,
  'Quote templates. Members delete them');
reset role;

-- =============================================================================
-- Photos on quotes and invoices
-- =============================================================================
select pg_temp.login('dddddddd-0000-4000-8000-000000000004');
insert into public.document_photos (organization_id, quote_id, image, caption)
values (pg_temp.get('org_a')::uuid, pg_temp.get('q_opt')::uuid, 'data:image/webp;base64,UklGRg==', '  Before ');
select pg_temp.put('photo1', (select id::text from public.document_photos where quote_id = pg_temp.get('q_opt')::uuid));
select pg_temp.ok((select caption = 'Before' and created_by = 'dddddddd-0000-4000-8000-000000000004'::uuid
                     from public.document_photos where id = pg_temp.get('photo1')::uuid),
  'Photos. Members add photos to a quote');
select pg_temp.throws(format($q$insert into public.document_photos (organization_id, quote_id, invoice_id, image) values (%L, %L, %L, 'data:image/png;base64,AA==')$q$,
  pg_temp.get('org_a'), pg_temp.get('q_opt'), pg_temp.get('inv_opt')),
  'Photos. A photo belongs to one document', '%check constraint%');
select pg_temp.throws(format($q$insert into public.document_photos (organization_id, invoice_id, image) values (%L, %L, 'data:image/svg+xml;base64,PHN2Zz4=')$q$,
  pg_temp.get('org_a'), pg_temp.get('inv_opt')),
  'Photos. Only plain images', '%check constraint%');
select pg_temp.throws(format($q$insert into public.document_photos (organization_id, quote_id, image) values (%L, %L, 'data:image/png;base64,AA==')$q$,
  pg_temp.get('org_b'), pg_temp.get('q_opt')),
  'Photos. Not on another business''s quote', '%row-level security%');
select pg_temp.login('cccccccc-0000-4000-8000-000000000003');
select pg_temp.ok((select count(*) from public.document_photos where id = pg_temp.get('photo1')::uuid) = 1,
  'Photos. Viewers see them');
select pg_temp.ok(pg_temp.affected(format($q$delete from public.document_photos where id = %L$q$, pg_temp.get('photo1'))) = 0,
  'Photos. Viewers cannot remove them');
select pg_temp.login('99999999-0000-4000-8000-000000000007');
select pg_temp.ok((select count(*) from public.document_photos where id = pg_temp.get('photo1')::uuid) = 0,
  'Photos. Outsiders see none');
reset role;
-- q_opt is a draft again (earlier test): its link shows nothing.
set local role anon;
select pg_temp.ok(jsonb_array_length(public.get_public_photos(pg_temp.get('q_opt_key'))) = 0
                  and public.get_public_photo(pg_temp.get('q_opt_key'), pg_temp.get('photo1')::uuid) is null,
  'Photos. A draft''s photos are not public');
reset role;
update public.quotes set status = 'sent' where id = pg_temp.get('q_opt')::uuid;
set local role anon;
select pg_temp.ok(jsonb_array_length(public.get_public_photos(pg_temp.get('q_opt_key'))) = 1
                  and public.get_public_photo(pg_temp.get('q_opt_key'), pg_temp.get('photo1')::uuid) like 'data:image/webp%'
                  and public.get_public_photo(pg_temp.get('cn1_key'), pg_temp.get('photo1')::uuid) is null,
  'Photos. The customer sees a sent quote''s photos, and only with its own link');
select pg_temp.throws($q$select * from public.document_photos$q$, 'Photos. Nobody reads the table without signing in', '%permission denied%');
reset role;

-- =============================================================================
-- Business page, review link and online booking
-- =============================================================================
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
insert into public.catalog_items (organization_id, name, unit_price_minor, tax_rate_bp)
values (pg_temp.get('org_a')::uuid, 'Page service', 5000, 2100);
insert into public.business_pages (organization_id, slug, headline, about)
values (pg_temp.get('org_a')::uuid, ' My-Shop ', '  Fast fixes ', '');
select pg_temp.ok((select slug = 'my-shop' and headline = 'Fast fixes' and about is null and not published
                     from public.business_pages where organization_id = pg_temp.get('org_a')::uuid),
  'Page. The owner makes a page; the address and texts are tidied');
select pg_temp.throws(format($q$update public.business_pages set slug = 'a--b' where organization_id = %L$q$, pg_temp.get('org_a')),
  'Page. No double hyphens in the address', '%check constraint%');
select pg_temp.throws(format($q$update public.business_pages set slug = 'ab' where organization_id = %L$q$, pg_temp.get('org_a')),
  'Page. The address is at least 3 characters', '%check constraint%');
select pg_temp.throws(format($q$update public.organizations set review_link = 'http://example.com' where id = %L$q$, pg_temp.get('org_a')),
  'Reviews. Only https links', '%check constraint%');
update public.organizations set review_link = 'https://g.page/r/example/review' where id = pg_temp.get('org_a')::uuid;
select pg_temp.login('dddddddd-0000-4000-8000-000000000004');
select pg_temp.ok(pg_temp.affected(format($q$update public.business_pages set published = true where organization_id = %L$q$, pg_temp.get('org_a'))) = 0,
  'Page. Members cannot change it');
select pg_temp.ok(pg_temp.affected(format($q$update public.organizations set review_link = null where id = %L$q$, pg_temp.get('org_a'))) = 0,
  'Reviews. Members cannot change the review link');
select pg_temp.ok((public.get_business_page('my-shop')->>'published')::boolean = false,
  'Page. Members preview the unpublished page');
select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
select pg_temp.ok((select count(*) from public.business_pages) = 0 and public.get_business_page('my-shop') is null,
  'Page. Another business sees neither the row nor the unpublished page');
select pg_temp.throws(format($q$insert into public.business_pages (organization_id, slug) values (%L, 'MY-SHOP')$q$, pg_temp.get('org_b')),
  'Page. Each address is used once', '%duplicate key%');
select pg_temp.throws(format($q$insert into public.business_pages (organization_id, slug) values (%L, 'stolen-page')$q$, pg_temp.get('org_a')),
  'Page. Not for another business', '%row-level security%');
select pg_temp.login(null);
select pg_temp.ok(public.get_business_page('my-shop') is null, 'Page. Visitors see nothing before it is published');
reset role;
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
update public.business_pages set published = true, show_contact = false where organization_id = pg_temp.get('org_a')::uuid;
select pg_temp.login(null);
select pg_temp.ok((select j->>'name' = 'Org A' and j->>'review_link' = 'https://g.page/r/example/review'
                          and j->'phone' = 'null'::jsonb and j->'email' = 'null'::jsonb
                          and j->'services' @> '[{"name": "Page service", "unit_price_minor": 5000, "tax_rate_bp": 2100}]'::jsonb
                          and (j->>'booking')::boolean = false
                     from (select public.get_business_page('MY-SHOP') as j) x),
  'Page. Visitors see the published page, without contact details when hidden');
select pg_temp.ok(public.get_public_branding(pg_temp.get('rmi_key'))->>'review_link' = 'https://g.page/r/example/review'
                  and public.get_public_branding(pg_temp.get('q_opt_key'))->'review_link' = 'null'::jsonb,
  'Reviews. The review link shows on a paid invoice only');
select pg_temp.throws($q$select * from public.business_pages$q$, 'Page. Visitors do not read the table', '%permission denied%');
select pg_temp.ok(public.get_booking_slots('my-shop') is null, 'Booking. Off until the owner turns it on');
reset role;

select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.throws(format($q$insert into public.booking_settings (organization_id, enabled, day_start, day_end, slot_minutes) values (%L, true, '09:00', '09:30', 60)$q$, pg_temp.get('org_a')),
  'Booking. A visit must fit in the day', '%must fit%');
select pg_temp.throws(format($q$insert into public.booking_settings (organization_id, enabled, slot_minutes) values (%L, true, 50)$q$, pg_temp.get('org_a')),
  'Booking. Visits are whole quarters of an hour', '%check constraint%');
insert into public.booking_settings (organization_id, enabled, weekdays, day_start, day_end, slot_minutes, notice_hours, days_ahead, note)
values (pg_temp.get('org_a')::uuid, true, '{7,1,2,3,4,5,6,1}', '09:00', '17:00', 60, 0, 7, '  I confirm by phone. ');
select pg_temp.ok((select weekdays = '{1,2,3,4,5,6,7}'::smallint[] and note = 'I confirm by phone.'
                     from public.booking_settings where organization_id = pg_temp.get('org_a')::uuid),
  'Booking. The owner turns it on; days are tidied');
select pg_temp.login('dddddddd-0000-4000-8000-000000000004');
select pg_temp.ok(pg_temp.affected(format($q$update public.booking_settings set enabled = false where organization_id = %L$q$, pg_temp.get('org_a'))) = 0,
  'Booking. Members cannot change the settings');
select pg_temp.login(null);
select pg_temp.ok((select jsonb_array_length(j->'slots') between 1 and 800 and (j->>'slot_minutes')::int = 60
                          and j->>'timezone' = 'Europe/Amsterdam' and j->>'note' = 'I confirm by phone.'
                     from (select public.get_booking_slots('my-shop') as j) x),
  'Booking. Visitors see the free times');
reset role;
select pg_temp.put('slot1', (select public.get_booking_slots('my-shop')->'slots'->>0));
select pg_temp.login(null);
select pg_temp.throws(format($q$select public.book_slot('my-shop', %L::timestamptz + interval '7 minutes', 'Vera', 'vera@example.com', null, null)$q$, pg_temp.get('slot1')),
  'Booking. Only the offered times', '%no longer free%');
select pg_temp.throws(format($q$select public.book_slot('my-shop', %L, 'Vera', ' ', ' ', null)$q$, pg_temp.get('slot1')),
  'Booking. An email or phone is needed', '%email address or phone%');
select public.book_slot('my-shop', pg_temp.get('slot1')::timestamptz, ' Vera ', ' Vera@Example.com ', null, 'Leaking tap');
select pg_temp.ok(not (public.get_booking_slots('my-shop')->'slots' @> to_jsonb(array[pg_temp.get('slot1')::timestamptz])),
  'Booking. A booked time is no longer offered');
select pg_temp.throws(format($q$select public.book_slot('my-shop', %L, 'Max', null, '0612345678', null)$q$, pg_temp.get('slot1')),
  'Booking. Nobody books the same time twice', '%no longer free%');
select pg_temp.throws($q$select * from public.bookings$q$, 'Booking. Visitors do not read bookings', '%permission denied%');
reset role;
select pg_temp.login('dddddddd-0000-4000-8000-000000000004');
select pg_temp.put('booking1', (select id::text from public.bookings where organization_id = pg_temp.get('org_a')::uuid));
select pg_temp.ok((select b.name = 'Vera' and b.email = 'vera@example.com' and b.ends_at = b.starts_at + interval '60 minutes'
                          and l.source = 'booking' and l.message = 'Leaking tap'
                     from public.bookings b join public.leads l on l.id = b.lead_id
                    where b.id = pg_temp.get('booking1')::uuid),
  'Booking. The team sees the booking, and it is a lead too');
select pg_temp.ok(pg_temp.affected(format($q$update public.bookings set status = 'confirmed' where id = %L$q$, pg_temp.get('booking1'))) = 1,
  'Booking. Members confirm a booking');
select pg_temp.throws(format($q$update public.bookings set starts_at = now() where id = %L$q$, pg_temp.get('booking1')),
  'Booking. Nobody moves a booking', '%permission denied%');
select pg_temp.login('cccccccc-0000-4000-8000-000000000003');
select pg_temp.ok(pg_temp.affected(format($q$update public.bookings set status = 'cancelled' where id = %L$q$, pg_temp.get('booking1'))) = 0,
  'Booking. Viewers cannot cancel');
select pg_temp.login('99999999-0000-4000-8000-000000000007');
select pg_temp.ok((select count(*) from public.bookings) = 0, 'Booking. Outsiders see none');
select pg_temp.login('dddddddd-0000-4000-8000-000000000004');
update public.bookings set status = 'cancelled' where id = pg_temp.get('booking1')::uuid;
select pg_temp.throws(format($q$update public.bookings set status = 'confirmed' where id = %L$q$, pg_temp.get('booking1')),
  'Booking. A cancelled booking stays cancelled', '%cannot be brought back%');
select pg_temp.login(null);
select pg_temp.ok(public.get_booking_slots('my-shop')->'slots' @> to_jsonb(array[pg_temp.get('slot1')::timestamptz]),
  'Booking. A cancelled time is free again');
reset role;
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
update public.business_pages set published = false where organization_id = pg_temp.get('org_a')::uuid;
select pg_temp.login(null);
select pg_temp.ok(public.get_booking_slots('my-shop') is null and public.get_business_page('my-shop') is null,
  'Booking. Unpublishing the page closes booking');
select pg_temp.throws(format($q$select public.book_slot('my-shop', %L, 'Max', null, '0612345678', null)$q$, pg_temp.get('slot1')),
  'Booking. Nothing to book on an unpublished page', '%not available%');
reset role;

-- =============================================================================
-- Jobs, checklists, job photos, time and the customer page
-- =============================================================================
select pg_temp.login('dddddddd-0000-4000-8000-000000000004');
select pg_temp.throws(format($q$insert into public.jobs (organization_id, title, assigned_to) values (%L, 'Roof', 'bbbbbbbb-0000-4000-8000-000000000002')$q$, pg_temp.get('org_a')),
  'Jobs. Only given to someone in the team', '%someone in your team%');
insert into public.jobs (organization_id, contact_id, title, address, assigned_to, starts_at, ends_at)
values (pg_temp.get('org_a')::uuid, pg_temp.get('contact_a')::uuid, '  Fix roof ', ' ', 'dddddddd-0000-4000-8000-000000000004',
        now() + interval '1 day', now() + interval '1 day 3 hours');
select pg_temp.put('job1', (select id::text from public.jobs where title = 'Fix roof'));
select pg_temp.ok((select status = 'planned' and address is null and created_by = 'dddddddd-0000-4000-8000-000000000004'::uuid
                     from public.jobs where id = pg_temp.get('job1')::uuid),
  'Jobs. Members plan a job');
select pg_temp.throws(format($q$update public.jobs set ends_at = starts_at - interval '1 hour' where id = %L$q$, pg_temp.get('job1')),
  'Jobs. A job ends after it starts', '%check constraint%');
insert into public.job_checklist_items (organization_id, job_id, body) values (pg_temp.get('org_a')::uuid, pg_temp.get('job1')::uuid, ' Bring ladder ');
select pg_temp.put('check1', (select id::text from public.job_checklist_items where job_id = pg_temp.get('job1')::uuid));
update public.job_checklist_items set done = true where id = pg_temp.get('check1')::uuid;
select pg_temp.ok((select body = 'Bring ladder' and done_at is not null and done_by = 'dddddddd-0000-4000-8000-000000000004'::uuid
                     from public.job_checklist_items where id = pg_temp.get('check1')::uuid),
  'Jobs. Ticking a checklist item records who and when');
update public.job_checklist_items set done = false where id = pg_temp.get('check1')::uuid;
select pg_temp.ok((select done_at is null and done_by is null from public.job_checklist_items where id = pg_temp.get('check1')::uuid),
  'Jobs. Unticking clears it');
insert into public.document_photos (organization_id, job_id, image, caption)
values (pg_temp.get('org_a')::uuid, pg_temp.get('job1')::uuid, 'data:image/jpeg;base64,/9j/', 'Before');
select pg_temp.ok((select count(*) = 1 from public.document_photos where job_id = pg_temp.get('job1')::uuid),
  'Jobs. Members add before and after photos');
select pg_temp.throws(format($q$insert into public.document_photos (organization_id, job_id, quote_id, image) values (%L, %L, %L, 'data:image/png;base64,AA==')$q$,
  pg_temp.get('org_a'), pg_temp.get('job1'), pg_temp.get('q_opt')),
  'Jobs. A photo belongs to one job or document', '%check constraint%');

insert into public.time_entries (organization_id, job_id, started_at, ended_at, note)
values (pg_temp.get('org_a')::uuid, pg_temp.get('job1')::uuid, now() - interval '3 hours', now() - interval '30 minutes', ' Tiles ');
select pg_temp.put('time1', (select id::text from public.time_entries where job_id = pg_temp.get('job1')::uuid));
insert into public.time_entries (organization_id, job_id, started_at)
values (pg_temp.get('org_a')::uuid, pg_temp.get('job1')::uuid, now() - interval '10 minutes');
select pg_temp.ok((select count(*) = 2 and bool_and(user_id = 'dddddddd-0000-4000-8000-000000000004'::uuid)
                     from public.time_entries where job_id = pg_temp.get('job1')::uuid),
  'Time. Members log time; it is theirs');
select pg_temp.throws(format($q$insert into public.time_entries (organization_id, job_id) values (%L, %L)$q$, pg_temp.get('org_a'), pg_temp.get('job1')),
  'Time. One running timer per person', '%duplicate key%');
select pg_temp.throws(format($q$insert into public.time_entries (organization_id, job_id, started_at, ended_at) values (%L, %L, now(), now() + interval '2 hours')$q$, pg_temp.get('org_a'), pg_temp.get('job1')),
  'Time. Nobody logs time in the future', '%future%');

select pg_temp.login('cccccccc-0000-4000-8000-000000000003');
select pg_temp.ok((select count(*) = 1 from public.jobs where id = pg_temp.get('job1')::uuid)
                  and pg_temp.affected(format($q$update public.jobs set status = 'busy' where id = %L$q$, pg_temp.get('job1'))) = 0,
  'Jobs. Viewers see jobs but cannot change them');
select pg_temp.throws(format($q$select public.bill_job_hours(%L, 6000, 2100)$q$, pg_temp.get('job1')),
  'Time. Viewers cannot bill hours', '%job not found%');
select pg_temp.login('99999999-0000-4000-8000-000000000007');
select pg_temp.ok((select count(*) from public.jobs) = 0 and (select count(*) from public.time_entries) = 0
                  and (select count(*) from public.job_checklist_items) = 0,
  'Jobs. Outsiders see nothing');

select pg_temp.login('dddddddd-0000-4000-8000-000000000004');
select pg_temp.put('job_inv', public.bill_job_hours(pg_temp.get('job1')::uuid, 6000, 2100)::text);
select pg_temp.ok((select i.status = 'draft' and i.contact_id = pg_temp.get('contact_a')::uuid and i.title = 'Fix roof'
                          and (select count(*) = 1 and min(quantity) = 2.50 and min(unit_price_minor) = 6000
                                 from public.invoice_items where invoice_id = i.id)
                     from public.invoices i where i.id = pg_temp.get('job_inv')::uuid),
  'Time. Billing puts the finished hours on a draft invoice');
select pg_temp.ok((select status = 'invoiced' and invoice_id = pg_temp.get('job_inv')::uuid from public.jobs where id = pg_temp.get('job1')::uuid)
                  and (select count(*) = 1 from public.time_entries where job_id = pg_temp.get('job1')::uuid and invoice_id is not null),
  'Time. The job is invoiced; the running timer is not billed');
select pg_temp.throws(format($q$select public.bill_job_hours(%L, 6000, 2100)$q$, pg_temp.get('job1')),
  'Time. Hours are billed once', '%no unbilled hours%');
select pg_temp.throws(format($q$update public.time_entries set ended_at = ended_at - interval '1 hour' where id = %L$q$, pg_temp.get('time1')),
  'Time. Billed time is locked', '%billed time cannot be changed%');
select pg_temp.throws(format($q$update public.time_entries set invoice_id = null where id = %L$q$, pg_temp.get('time1')),
  'Time. Billed time cannot be unlinked by hand', '%billed time cannot be changed%');
delete from public.invoices where id = pg_temp.get('job_inv')::uuid;
select pg_temp.ok((select invoice_id is null from public.time_entries where id = pg_temp.get('time1')::uuid),
  'Time. Deleting the draft invoice frees the hours again');

insert into public.quotes (organization_id, title, customer_name, contact_id)
values (pg_temp.get('org_a')::uuid, 'Portal draft', 'Draft customer', pg_temp.get('contact_a')::uuid);
reset role;
select pg_temp.put('portal_key', (select portal_key from public.contacts where id = pg_temp.get('contact_a')::uuid));
select pg_temp.put('portal_name', (select name from public.contacts where id = pg_temp.get('contact_a')::uuid));
select pg_temp.put('portal_sent', (select count(*)::text from public.quotes where contact_id = pg_temp.get('contact_a')::uuid and status <> 'draft'));
select pg_temp.login(null);
select pg_temp.ok((select j->>'customer' = pg_temp.get('portal_name') and j->>'business' = 'Org A'
                          and jsonb_array_length(j->'quotes') = pg_temp.get('portal_sent')::int
                          and not (j->'quotes' @> '[{"title": "Portal draft"}]'::jsonb)
                          and jsonb_typeof(j->'quotes') = 'array' and jsonb_typeof(j->'invoices') = 'array'
                          and not (j->'quotes' @> '[{"status": "draft"}]'::jsonb)
                          and not (j->'invoices' @> '[{"status": "draft"}]'::jsonb)
                     from (select public.get_customer_portal(pg_temp.get('portal_key')) as j) x)
                  and public.get_customer_portal(repeat('0', 32)) is null,
  'Customer page. The link shows the customer''s sent documents, never drafts');
select pg_temp.throws($q$select * from public.jobs$q$, 'Jobs. Visitors read nothing', '%permission denied%');
select pg_temp.login('cccccccc-0000-4000-8000-000000000003');
select pg_temp.throws(format($q$select public.reset_customer_portal(%L)$q$, pg_temp.get('contact_a')),
  'Customer page. Viewers cannot replace the link', '%customer not found%');
select pg_temp.login('dddddddd-0000-4000-8000-000000000004');
select pg_temp.ok(public.reset_customer_portal(pg_temp.get('contact_a')::uuid) <> pg_temp.get('portal_key'),
  'Customer page. Members replace the link');
select pg_temp.login(null);
select pg_temp.ok(public.get_customer_portal(pg_temp.get('portal_key')) is null, 'Customer page. The old link stops working');
reset role;

-- =============================================================================
-- Phone notifications
-- =============================================================================
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
select public.save_push_subscription('https://push.example.com/alice-phone', repeat('A', 87), repeat('a', 22));
select pg_temp.ok((select count(*) from public.push_subscriptions) = 1, 'Push: Alice sees her own device');
select pg_temp.throws($q$select p256dh from public.push_subscriptions$q$, 'Push: the device keys cannot be read back', '%permission denied%');
select pg_temp.throws($q$insert into public.push_subscriptions (endpoint, p256dh, auth) values ('https://x.example.com/1', repeat('A', 87), repeat('a', 22))$q$,
  'Push: devices are saved only through save_push_subscription', '%permission denied%');
select pg_temp.throws($q$select public.save_push_subscription('http://insecure.example.com/1', repeat('A', 87), repeat('a', 22))$q$,
  'Push: only https push addresses', '%check%');
select pg_temp.throws($q$select * from public.push_targets('quote', 'x')$q$, 'Push: people cannot list devices to send to', '%permission denied%');
select pg_temp.throws($q$select * from public.push_keys()$q$, 'Push: people cannot read the signing keys', '%permission denied%');

select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
select pg_temp.ok((select count(*) from public.push_subscriptions) = 0, 'Push: Bob does not see Alice''s device');
select pg_temp.ok(pg_temp.affected($q$delete from public.push_subscriptions$q$) = 0, 'Push: Bob cannot remove Alice''s device');
select public.save_push_subscription('https://push.example.com/bob-phone', repeat('B', 87), repeat('b', 22));
select pg_temp.put('push_quote_b_key', (select public_key from public.quotes where organization_id = pg_temp.get('org_b')::uuid order by created_at limit 1));

select pg_temp.login('dddddddd-0000-4000-8000-000000000004');
select public.save_push_subscription('https://push.example.com/shared-laptop', repeat('D', 87), repeat('d', 22));
select pg_temp.login('99999999-0000-4000-8000-000000000007');
select public.save_push_subscription('https://push.example.com/shared-laptop', repeat('E', 87), repeat('e', 22));
select pg_temp.ok((select count(*) from public.push_subscriptions) = 1, 'Push: a shared device moves to whoever switched it on last');
select pg_temp.login('dddddddd-0000-4000-8000-000000000004');
select pg_temp.ok((select count(*) from public.push_subscriptions) = 0, 'Push: ... and leaves the previous person');
select public.save_push_subscription('https://push.example.com/member-phone', repeat('D', 87), repeat('d', 22));
select pg_temp.put('push_quote_key', (select public_key from public.quotes where organization_id = pg_temp.get('org_a')::uuid order by created_at limit 1));
select pg_temp.put('push_quote', (select id::text from public.quotes where public_key = pg_temp.get('push_quote_key')));

select pg_temp.login(null);
select pg_temp.throws($q$select public.save_push_subscription('https://push.example.com/anon', repeat('A', 87), repeat('a', 22))$q$,
  'Push: signed-out visitors cannot save a device', '%permission denied%');
select pg_temp.throws($q$select * from public.push_targets('quote', 'x')$q$, 'Push: signed-out visitors cannot list devices', '%permission denied%');

reset role;
select pg_temp.put('push_form_key', (select public_key from public.inquiry_forms where organization_id = pg_temp.get('org_a')::uuid));
select set_config('request.jwt.claims', '', true);
set local role service_role;
select pg_temp.ok(
  (select array_agg(endpoint order by endpoint) from public.push_targets('quote', pg_temp.get('push_quote_key')))
    = array['https://push.example.com/alice-phone', 'https://push.example.com/member-phone'],
  'Push: a customer answering a quote of A reaches the devices of A''s team only');
select pg_temp.ok(
  (select bool_and(target_id = pg_temp.get('push_quote')::uuid and organization_id = pg_temp.get('org_a')::uuid)
     from public.push_targets('quote', pg_temp.get('push_quote_key'))),
  'Push: the quote and business are named for the link');
select pg_temp.ok((select count(*) from public.push_targets('quote', repeat('0', 32))) = 0, 'Push: an unknown key reaches nobody');
select pg_temp.ok(
  (select array_agg(endpoint) from public.push_targets('quote', pg_temp.get('push_quote_b_key')))
    = array['https://push.example.com/bob-phone'],
  'Push: a customer of B reaches Bob only');
select pg_temp.ok(
  (select count(*) from public.push_targets('form', pg_temp.get('push_form_key'))) = 2,
  'Push: an inquiry to A reaches A''s team');
select public.forget_push_subscription('https://push.example.com/bob-phone');
select pg_temp.ok((select count(*) from public.push_subscriptions where endpoint like '%bob-phone') = 0, 'Push: the server removes a device the push service forgot');
select pg_temp.ok((select public_key from public.push_keys('pub-1', 'priv-1')) = 'pub-1', 'Push: the first key pair is stored');
select pg_temp.ok((select public_key from public.push_keys('pub-2', 'priv-2')) = 'pub-1', 'Push: a second pair never replaces the first');
reset role;

-- =============================================================================
-- 2-step login
-- =============================================================================
create function pg_temp.login_aal(p_user uuid, p_aal text)
returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated', 'aal', p_aal)::text, true);
  perform set_config('role', 'authenticated', true);
end $$;

select pg_temp.login_aal('aaaaaaaa-0000-4000-8000-000000000001', 'aal1');
select pg_temp.ok(not public.two_step_enabled(), '2-step: off by default');
select pg_temp.put('two_step_orgs', (select count(*)::text from public.organizations));
select pg_temp.throws($q$select public.turn_on_two_step()$q$, '2-step: cannot be turned on without typing a code', '%code from your app%');

select pg_temp.login_aal('aaaaaaaa-0000-4000-8000-000000000001', 'aal2');
select public.turn_on_two_step();
select pg_temp.ok(public.two_step_enabled(), '2-step: on after typing a code');
select pg_temp.ok((select count(*) from public.organizations)::text = pg_temp.get('two_step_orgs'), '2-step: with the code, Alice sees her businesses');
select pg_temp.ok((select count(*) from public.quotes) > 0, '2-step: ... and their quotes');
select pg_temp.put('two_step_member', (select id::text from public.organization_memberships
  where organization_id = pg_temp.get('org_a')::uuid and user_id = 'dddddddd-0000-4000-8000-000000000004'));

select pg_temp.login_aal('aaaaaaaa-0000-4000-8000-000000000001', 'aal1');
select pg_temp.ok((select count(*) from public.organizations) = 0, '2-step: password only: no businesses');
select pg_temp.ok((select count(*) from public.quotes) = 0, '2-step: password only: no quotes');
select pg_temp.ok((select count(*) from public.contacts) = 0, '2-step: password only: no customers');
select pg_temp.ok((select count(*) from public.invoices) = 0, '2-step: password only: no invoices');
select pg_temp.ok(not private.is_member(pg_temp.get('org_a')::uuid), '2-step: password only: not treated as a member');
select pg_temp.ok(pg_temp.affected(format($q$update public.organizations set name = 'Hacked' where id = %L$q$, pg_temp.get('org_a'))) = 0,
  '2-step: password only: cannot rename the business');
select pg_temp.throws(format($q$select public.create_invitation(%L, 'intruder@example.com', 'admin')$q$, pg_temp.get('org_a')),
  '2-step: password only: cannot invite someone in');
select pg_temp.throws(format($q$select public.remove_member(%L)$q$, pg_temp.get('two_step_member')),
  '2-step: password only: cannot remove team members', '%2-step%');
select pg_temp.throws(format($q$select public.change_member_role(%L, 'admin')$q$, pg_temp.get('two_step_member')),
  '2-step: password only: cannot change roles', '%2-step%');
select pg_temp.throws($q$select public.turn_off_two_step()$q$, '2-step: password only: cannot turn it off', '%code from your app%');

select pg_temp.login('dddddddd-0000-4000-8000-000000000004');
select pg_temp.ok(private.is_member(pg_temp.get('org_a')::uuid), '2-step: Alice''s setting does not affect her team');

select pg_temp.login_aal('aaaaaaaa-0000-4000-8000-000000000001', 'aal2');
select public.turn_off_two_step();
select pg_temp.login_aal('aaaaaaaa-0000-4000-8000-000000000001', 'aal1');
select pg_temp.ok((select count(*) from public.organizations)::text = pg_temp.get('two_step_orgs'), '2-step: turned off, the password is enough again');
reset role;

-- =============================================================================
-- Founder tools: dashboard, feedback, community reports
-- =============================================================================
reset role;
-- On the live project the founder's real account already exists: use it
-- (only as a login inside this rolled-back test) instead of a stand-in.
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data)
select 'f0000000-0000-4000-8000-0000000000f1', 'avenordigitalstudios@gmail.com', now(), '{"display_name":"Founder"}'
 where not exists (select 1 from auth.users where lower(email) = 'avenordigitalstudios@gmail.com');
select pg_temp.put('founder', (select id::text from auth.users where lower(email) = 'avenordigitalstudios@gmail.com' limit 1));
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('f0000000-0000-4000-8000-0000000000f2', 'someone@test.meridian', null, '{}'),
  ('f0000000-0000-4000-8000-0000000000f3', 'seller@test.meridian', now(), '{"display_name":"Seller"}');

select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.ok(not public.is_operator(), 'Founder: a business owner is not the founder');
select pg_temp.throws($q$select public.founder_stats()$q$, 'Founder: others cannot read the dashboard', '%founders only%');
select pg_temp.throws($q$select * from public.founder_feedback()$q$, 'Founder: others cannot read feedback', '%founders only%');
select pg_temp.throws($q$select * from public.founder_reports()$q$, 'Founder: others cannot read reports', '%founders only%');
select pg_temp.throws($q$select * from private.operators$q$, 'Founder: the founder list is out of reach', '%permission denied%');

-- Feedback
insert into public.feedback (organization_id, page, message) values (pg_temp.get('org_a')::uuid, '/o/x/quotes', '  The quote page is great  ');
select pg_temp.throws($q$select * from public.feedback$q$, 'Feedback: people cannot read feedback back', '%permission denied%');
select pg_temp.throws(format($q$insert into public.feedback (organization_id, message) values (%L, 'Hi')$q$, pg_temp.get('org_b')),
  'Feedback: cannot be filed under someone else''s business', '%row-level security%');
select pg_temp.throws($q$insert into public.feedback (message) values ('   ')$q$, 'Feedback: cannot be empty');
select pg_temp.throws($q$insert into public.feedback (user_id, message) values ('bbbbbbbb-0000-4000-8000-000000000002', 'Pretend')$q$,
  'Feedback: cannot be sent as someone else', '%permission denied%');
do $$ begin for i in 1..9 loop insert into public.feedback (message) values ('Idea ' || i); end loop; end $$;
select pg_temp.throws($q$insert into public.feedback (message) values ('One too many')$q$, 'Feedback: at most 10 a day', '%too much feedback%');
select pg_temp.login(null);
select pg_temp.throws($q$insert into public.feedback (message) values ('Anon')$q$, 'Feedback: signed-out visitors cannot send it', '%permission denied%');

-- Unconfirmed address with an operator-like setup does not count
select pg_temp.login('f0000000-0000-4000-8000-0000000000f2');
select pg_temp.ok(not public.is_operator(), 'Founder: an unconfirmed account is not the founder');

-- The founder
select pg_temp.login(pg_temp.get('founder')::uuid);
select pg_temp.ok(public.is_operator(), 'Founder: the confirmed founder address is recognised');
select pg_temp.ok((public.founder_stats() ->> 'people')::int >= 10 and jsonb_array_length(public.founder_stats() -> 'weeks') = 12,
  'Founder: the dashboard counts people and shows 12 weeks');
select pg_temp.put('fb_open', public.founder_stats() ->> 'feedback_open');
select pg_temp.ok(pg_temp.get('fb_open')::int >= 10, 'Founder: open feedback is counted');
select pg_temp.ok((select message from public.founder_feedback() where page = '/o/x/quotes') = 'The quote page is great',
  'Founder: reads feedback, trimmed');
select pg_temp.ok((select sender_email from public.founder_feedback() where page = '/o/x/quotes') = 'a@test.meridian',
  'Founder: sees who sent it, to reply');
select public.founder_mark_feedback((select id from public.founder_feedback() where page = '/o/x/quotes'), true);
select pg_temp.ok((public.founder_stats() ->> 'feedback_open')::int = pg_temp.get('fb_open')::int - 1, 'Founder: marks feedback done');
select pg_temp.ok((select count(*) from public.quotes where organization_id in (pg_temp.get('org_a')::uuid, pg_temp.get('org_b')::uuid)) = 0
                  and (select count(*) from public.contacts where organization_id in (pg_temp.get('org_a')::uuid, pg_temp.get('org_b')::uuid)) = 0,
  'Founder: still sees nobody''s quotes or customers');

-- Reports
select pg_temp.login('f0000000-0000-4000-8000-0000000000f3');
insert into public.community_profiles (user_id, name, headline) values ('f0000000-0000-4000-8000-0000000000f3', 'Seller', 'Watches');
insert into public.community_posts (author_id, body) values ('f0000000-0000-4000-8000-0000000000f3', 'Cheap watches, click here');
select pg_temp.put('spam_post', (select id::text from public.community_posts where body = 'Cheap watches, click here'));
select pg_temp.login('c0000000-0000-4000-8000-0000000000b2');
insert into public.community_reports (reporter_id, post_id, reason, details) values ('c0000000-0000-4000-8000-0000000000b2', pg_temp.get('spam_post')::uuid, 'spam', 'Selling watches');
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.ok((select count(*) from public.community_posts where id = pg_temp.get('spam_post')::uuid) = 1, 'Reports: one report does not hide a post');
select pg_temp.throws(format($q$select public.founder_moderate(%L, 'remove')$q$, pg_temp.get('spam_post')), 'Reports: only the founder can remove posts', '%founders only%');

select pg_temp.login(pg_temp.get('founder')::uuid);
select pg_temp.ok((select reports from public.founder_reports() where post_id = pg_temp.get('spam_post')::uuid) = 1
  and (select details[1] from public.founder_reports() where post_id = pg_temp.get('spam_post')::uuid) = 'Selling watches',
  'Reports: the founder sees the report and what was said');
select public.founder_moderate(pg_temp.get('spam_post')::uuid, 'remove');
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.ok((select count(*) from public.community_posts where id = pg_temp.get('spam_post')::uuid) = 0, 'Reports: a removed post disappears');
select pg_temp.login(pg_temp.get('founder')::uuid);
select pg_temp.ok((select count(*) from public.founder_reports() where post_id = pg_temp.get('spam_post')::uuid) = 0, 'Reports: a decided report leaves the list');
select public.founder_moderate(pg_temp.get('spam_post')::uuid, 'keep');
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.ok((select count(*) from public.community_posts where id = pg_temp.get('spam_post')::uuid) = 1, 'Reports: a kept post comes back');

select pg_temp.login(pg_temp.get('founder')::uuid);
select public.founder_moderate(pg_temp.get('spam_post')::uuid, 'suspend');
select pg_temp.login('f0000000-0000-4000-8000-0000000000f3');
select pg_temp.throws($q$insert into public.community_posts (author_id, body) values ('f0000000-0000-4000-8000-0000000000f3', 'Back again')$q$,
  'Reports: a suspended account cannot post', '%can no longer post%');
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.ok((select count(*) from public.community_posts where author_id = 'f0000000-0000-4000-8000-0000000000f3') = 0,
  'Reports: a suspended account''s posts disappear');
select pg_temp.login(pg_temp.get('founder')::uuid);
select public.founder_moderate(pg_temp.get('spam_post')::uuid, 'unsuspend');
select pg_temp.login('f0000000-0000-4000-8000-0000000000f3');
insert into public.community_posts (author_id, body) values ('f0000000-0000-4000-8000-0000000000f3', 'Sorry, I will behave');
select pg_temp.pass('Reports: lifting the suspension lets them post again');
reset role;

-- =============================================================================
-- Business directory
-- =============================================================================
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
update public.business_pages set published = true, in_directory = false, service_area = 'Utrecht 100% tiles'
 where organization_id = pg_temp.get('org_a')::uuid;
select pg_temp.put('dir_slug', (select slug from public.business_pages where organization_id = pg_temp.get('org_a')::uuid));
select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
select pg_temp.ok((select count(*) from public.business_directory() where slug = pg_temp.get('dir_slug')) = 0,
  'Directory: a business is not listed until it chooses to be');
select pg_temp.login('dddddddd-0000-4000-8000-000000000004');
select pg_temp.ok(pg_temp.affected(format($q$update public.business_pages set in_directory = true where organization_id = %L$q$, pg_temp.get('org_a'))) = 0,
  'Directory: only the owner can list the business');
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
update public.business_pages set in_directory = true where organization_id = pg_temp.get('org_a')::uuid;
select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
select pg_temp.ok((select count(*) from public.business_directory() where slug = pg_temp.get('dir_slug')) = 1,
  'Directory: listed once the owner switches it on');
select pg_temp.ok((select count(*) from public.business_directory('utrecht') where slug = pg_temp.get('dir_slug')) = 1
  and (select count(*) from public.business_directory('amsterdam') where slug = pg_temp.get('dir_slug')) = 0,
  'Directory: search by place');
select pg_temp.ok((select count(*) from public.business_directory('100%') where slug = pg_temp.get('dir_slug')) = 1
  and (select count(*) from public.business_directory('1_0') where slug = pg_temp.get('dir_slug')) = 0,
  'Directory: search treats % and _ as plain text');
select pg_temp.login(null);
select pg_temp.throws($q$select * from public.business_directory()$q$, 'Directory: signed-out visitors cannot browse it', '%permission denied%');
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
update public.business_pages set published = false where organization_id = pg_temp.get('org_a')::uuid;
select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
select pg_temp.ok((select count(*) from public.business_directory() where slug = pg_temp.get('dir_slug')) = 0,
  'Directory: an unpublished page leaves the directory');
reset role;

-- =============================================================================
-- Sending email and text messages
-- =============================================================================
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
insert into public.invoices (organization_id, title, customer_name, customer_email)
values (pg_temp.get('org_a')::uuid, 'Send test', 'Cara Klant', 'cara@example.com');
select pg_temp.put('send_inv', (select id::text from public.invoices where title = 'Send test'));
insert into public.invoice_items (organization_id, invoice_id, description, quantity, unit_price_minor, tax_rate_bp)
values (pg_temp.get('org_a')::uuid, pg_temp.get('send_inv')::uuid, 'Work', 1, 10000, 0);
update public.invoices set status = 'sent' where id = pg_temp.get('send_inv')::uuid;
insert into public.invoices (organization_id, title, customer_name, customer_email)
values (pg_temp.get('org_a')::uuid, 'Send test two', 'Cara Klant', 'cara@example.com');
select pg_temp.put('send_inv2', (select id::text from public.invoices where title = 'Send test two'));
insert into public.invoice_items (organization_id, invoice_id, description, quantity, unit_price_minor, tax_rate_bp)
values (pg_temp.get('org_a')::uuid, pg_temp.get('send_inv2')::uuid, 'Work', 1, 10000, 0);
update public.invoices set status = 'sent' where id = pg_temp.get('send_inv2')::uuid;
insert into public.quotes (organization_id, title, customer_name, customer_email)
values (pg_temp.get('org_a')::uuid, 'Draft send test', 'Dirk', 'dirk@example.com');
select pg_temp.put('send_draft_q', (select id::text from public.quotes where title = 'Draft send test'));

select pg_temp.ok(
  (select send_to from public.begin_outbound(pg_temp.get('org_a')::uuid, 'email', 'invoice', pg_temp.get('send_inv')::uuid)) = 'cara@example.com',
  'Sending: the address comes from the invoice itself');
select pg_temp.put('send_msg', (select id::text from public.outbound_messages where target_id = pg_temp.get('send_inv')::uuid));
select pg_temp.ok((select status = 'sending' and not automatic and sent_by = 'aaaaaaaa-0000-4000-8000-000000000001'
                     from public.outbound_messages where id = pg_temp.get('send_msg')::uuid),
  'Sending: the message is recorded before it goes out');
select pg_temp.throws(format($q$select * from public.begin_outbound(%L, 'sms', 'invoice', %L)$q$, pg_temp.get('org_a'), pg_temp.get('send_inv')),
  'Sending: no phone number, no text message', '%no phone number%');
select pg_temp.throws(format($q$select * from public.begin_outbound(%L, 'email', 'quote', %L)$q$, pg_temp.get('org_a'), pg_temp.get('send_draft_q')),
  'Sending: a draft is never sent to the customer', '%only a sent document%');
select pg_temp.throws(format($q$select * from public.begin_outbound(%L, 'email', 'invoice', %L)$q$, pg_temp.get('org_b'), pg_temp.get('send_inv')),
  'Sending: nobody sends for a business they are not in', '%not allowed%');
select pg_temp.throws(format($q$select * from public.begin_outbound(%L, 'email', 'invoice', %L)$q$, pg_temp.get('org_a'), pg_temp.get('inv_b')),
  'Sending: another business''s invoice is never found', '%only a sent document%');
select pg_temp.throws(format($q$select * from public.begin_outbound(%L, 'fax', 'invoice', %L)$q$, pg_temp.get('org_a'), pg_temp.get('send_inv')),
  'Sending: only email and text messages', '%unknown channel%');
select pg_temp.throws(
  format($q$insert into public.outbound_messages (organization_id, channel, target_type, target_id, recipient) values (%L, 'email', 'invoice', %L, 'x@example.com')$q$,
         pg_temp.get('org_a'), pg_temp.get('send_inv')),
  'Sending: nobody writes the log directly', '%permission denied%');
select pg_temp.throws(format($q$update public.outbound_messages set status = 'sent' where id = %L$q$, pg_temp.get('send_msg')),
  'Sending: nobody edits the log directly', '%permission denied%');

select pg_temp.login('dddddddd-0000-4000-8000-000000000004');
select public.finish_outbound(pg_temp.get('send_msg')::uuid, false, 'nope');
select pg_temp.ok((select status = 'sending' from public.outbound_messages where id = pg_temp.get('send_msg')::uuid),
  'Sending: only the sender can record how it went');
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
select public.finish_outbound(pg_temp.get('send_msg')::uuid, true);
select pg_temp.ok((select status = 'sent' and error is null from public.outbound_messages where id = pg_temp.get('send_msg')::uuid)
                  and (select reminded_at is not null from public.invoices where id = pg_temp.get('send_inv')::uuid),
  'Sending: a sent message counts as a reminder');
select public.finish_outbound(pg_temp.get('send_msg')::uuid, false, 'late');
select pg_temp.ok((select status = 'sent' from public.outbound_messages where id = pg_temp.get('send_msg')::uuid),
  'Sending: a finished message stays as it was');

select public.begin_outbound(pg_temp.get('org_a')::uuid, 'email', 'invoice', pg_temp.get('send_inv')::uuid);
select public.begin_outbound(pg_temp.get('org_a')::uuid, 'email', 'invoice', pg_temp.get('send_inv')::uuid);
select pg_temp.throws(format($q$select * from public.begin_outbound(%L, 'email', 'invoice', %L)$q$, pg_temp.get('org_a'), pg_temp.get('send_inv')),
  'Sending: the same document goes out at most 3 times a day', '%3 times today%');

select pg_temp.login('cccccccc-0000-4000-8000-000000000003');
select pg_temp.throws(format($q$select * from public.begin_outbound(%L, 'email', 'invoice', %L)$q$, pg_temp.get('org_a'), pg_temp.get('send_inv')),
  'Sending: viewers cannot send', '%not allowed%');
select pg_temp.ok((select count(*) from public.outbound_messages where target_id = pg_temp.get('send_inv')::uuid) = 3,
  'Sending: everyone in the business sees what was sent');
select pg_temp.login('dddddddd-0000-4000-8000-000000000004');
select pg_temp.ok(pg_temp.affected(format($q$update public.organizations set remind_by_email = true where id = %L$q$, pg_temp.get('org_a'))) = 0,
  'Reminders: only the owner switches automatic reminders on');
select pg_temp.login('bbbbbbbb-0000-4000-8000-000000000002');
select pg_temp.ok((select count(*) from public.outbound_messages where target_id = pg_temp.get('send_inv')::uuid) = 0,
  'Sending: other businesses never see it');
select pg_temp.login(null);
select pg_temp.throws(format($q$select * from public.begin_outbound(%L, 'email', 'invoice', %L)$q$, pg_temp.get('org_a'), pg_temp.get('send_inv')),
  'Sending: signed-out visitors cannot send', '%permission denied%');

-- Daily limit
reset role;
insert into public.outbound_messages (organization_id, channel, target_type, target_id, recipient, status)
select pg_temp.get('org_a')::uuid, 'email', 'invoice', gen_random_uuid(), 'bulk@example.com', 'sent' from generate_series(1, 97);
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.throws(format($q$select * from public.begin_outbound(%L, 'email', 'invoice', %L)$q$, pg_temp.get('org_a'), pg_temp.get('send_inv2')),
  'Sending: a business sends at most 100 emails a day', '%daily sending limit%');
reset role;
delete from public.outbound_messages where recipient = 'bulk@example.com';

-- Automatic reminders
select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
update public.organizations set remind_by_email = true where id = pg_temp.get('org_a')::uuid;
reset role;
set local session_replication_role = replica;
update public.invoices set due_date = current_date - 2, issue_date = current_date - 20, reminded_at = null
 where id = pg_temp.get('send_inv')::uuid;
update public.bookings b set status = 'confirmed',
       starts_at = ((((now() at time zone o.timezone)::date + 1) + time '10:00') at time zone o.timezone),
       ends_at = ((((now() at time zone o.timezone)::date + 1) + time '11:00') at time zone o.timezone)
  from public.organizations o
 where o.id = b.organization_id and b.id = pg_temp.get('booking1')::uuid;
set local session_replication_role = origin;

select pg_temp.login('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.throws($q$select * from public.due_reminders()$q$, 'Reminders: people cannot list them', '%permission denied%');
select pg_temp.throws(format($q$select public.claim_reminder(%L, 'email', 'invoice', %L, 'x@example.com')$q$, pg_temp.get('org_a'), pg_temp.get('send_inv')),
  'Reminders: people cannot record them', '%permission denied%');

reset role;
select set_config('request.jwt.claims', '', true);
set local role service_role;
select pg_temp.ok(exists (select 1 from public.due_reminders()
                           where target_id = pg_temp.get('send_inv')::uuid and channel = 'email' and recipient = 'cara@example.com' and reply_to is not null),
  'Reminders: an overdue invoice is due a reminder');
select pg_temp.ok(not exists (select 1 from public.due_reminders() where channel = 'sms'),
  'Reminders: no text messages unless switched on');
select pg_temp.ok(not exists (select 1 from public.due_reminders() where organization_id = pg_temp.get('org_b')::uuid),
  'Reminders: only businesses that switched them on');
select pg_temp.ok(exists (select 1 from public.due_reminders()
                           where target_id = pg_temp.get('booking1')::uuid and recipient = 'vera@example.com'),
  'Reminders: a confirmed booking tomorrow is due a reminder');
select pg_temp.put('rem1', public.claim_reminder(pg_temp.get('org_a')::uuid, 'email', 'invoice', pg_temp.get('send_inv')::uuid, 'cara@example.com')::text);
select pg_temp.ok(pg_temp.get('rem1') is not null
                  and public.claim_reminder(pg_temp.get('org_a')::uuid, 'email', 'invoice', pg_temp.get('send_inv')::uuid, 'cara@example.com') is null,
  'Reminders: a job that runs twice sends once');
select public.finish_reminder(pg_temp.get('rem1')::uuid, true);
select pg_temp.ok(not exists (select 1 from public.due_reminders() where target_id = pg_temp.get('send_inv')::uuid),
  'Reminders: not again within a week');
reset role;

set local session_replication_role = replica;
update public.bookings set status = 'cancelled' where id = pg_temp.get('booking1')::uuid;
set local session_replication_role = origin;
set local role service_role;
select pg_temp.ok(not exists (select 1 from public.due_reminders() where target_id = pg_temp.get('booking1')::uuid),
  'Reminders: never for a cancelled booking');
reset role;

-- =============================================================================
-- Summary
-- =============================================================================
reset role;
select format('ALL SECURITY TESTS PASSED (%s assertions)', count(*)) as result from test_results;

rollback;
