-- Tenant isolation, RBAC and QR access rules
begin;
select plan(17);

create temp table fx on commit drop as select tests.fixture() as j;
grant select on fx to authenticated;

-- outsider (admin of org B) sees nothing of org A
select tests.login((select (j->>'outsider')::uuid from fx));
select is((select count(*)::int from public.control_points where org_id = (select (j->>'o1')::uuid from fx)), 0,
  'other tenant cannot read control points');
select is((select count(*)::int from public.walks where org_id = (select (j->>'o1')::uuid from fx)), 0,
  'other tenant cannot read walks');
select is((select count(*)::int from public.resolve_qr((select j->>'tok1' from fx))), 0,
  'QR token of other tenant resolves to nothing');
select throws_ok($$ insert into public.control_points(org_id, code, name) values ((select (j->>'o1')::uuid from fx), 'X-1', 'Hack') $$,
  '42501', null, 'other tenant cannot insert into org A');
select throws_ok($$ select public.sync_walk(jsonb_build_object('walk_id', (select j->>'walk' from fx), 'results', '[]'::jsonb)) $$,
  '42501', null, 'other tenant cannot sync org A walk');

-- worker: can read structure, cannot manage
select tests.login((select (j->>'worker')::uuid from fx));
select is((select count(*)::int from public.control_points), 3, 'worker reads own org control points');
select throws_ok($$ insert into public.control_points(org_id, code, name) values ((select (j->>'o1')::uuid from fx), 'X-2', 'Nope') $$,
  '42501', null, 'worker cannot create control points');
select is((select count(*)::int from public.resolve_qr((select j->>'tok1' from fx))), 1, 'member resolves QR token');
select is((select count(*)::int from public.walks), 1, 'worker sees assigned walk');
update public.memberships set role = 'company_admin' where user_id = auth.uid();
select is((select role::text from public.memberships where user_id = auth.uid()), 'worker', 'worker cannot escalate own role (RLS filters update)');
select throws_ok($$ select public.dashboard_summary((select (j->>'o1')::uuid from fx), now() - interval '1 day', now()) $$,
  '42501', null, 'worker has no dashboard access');
select throws_ok($$ update public.profiles set is_platform_admin = true where id = auth.uid() $$,
  '42501', null, 'user cannot make himself platform admin');

-- second worker does not see a walk assigned to someone else
select tests.login((select (j->>'worker2')::uuid from fx));
select is((select count(*)::int from public.walks), 0, 'unassigned worker does not see the walk');

-- manager: can manage and replace QR codes
select tests.login((select (j->>'mgr')::uuid from fx));
select lives_ok($$ select public.replace_qr_code((select id from public.qr_codes where token = (select j->>'tok1' from fx)), 'label damaged') $$,
  'manager replaces a QR code');
select is((select status::text from public.qr_codes where token = (select j->>'tok1' from fx)), 'revoked', 'old QR is revoked');
select is((select count(*)::int from public.qr_codes where entity_id = (select (j->>'cp1')::uuid from fx) and status = 'active'), 1,
  'exactly one active QR per control point');

-- admin can deactivate a worker; history is kept
select tests.login((select (j->>'admin')::uuid from fx));
update public.memberships set active = false where user_id = (select (j->>'worker2')::uuid from fx);
select ok((select deactivated_at is not null and not active from public.memberships where user_id = (select (j->>'worker2')::uuid from fx)),
  'deactivation sets deactivated_at and keeps the membership row');

select * from finish();
rollback;
