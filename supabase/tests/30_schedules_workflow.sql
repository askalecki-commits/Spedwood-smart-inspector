-- Schedule engine, status maintenance, instruction approval workflow, invitations
begin;
select plan(19);

create temp table fx on commit drop as select tests.fixture() as j;
grant select on fx to authenticated;

-- schedules (as superuser fixture)
insert into public.shifts(org_id, name, start_time, end_time, days_of_week)
select (j->>'o1')::uuid, 'Zmiana I', '06:00', '14:00', '{1,2,3,4,5}' from fx;
insert into public.shifts(org_id, name, start_time, end_time, days_of_week)
select (j->>'o1')::uuid, 'Zmiana III', '22:00', '06:00', '{1,2,3,4,5}' from fx;

insert into public.walk_schedules(org_id, walk_template_id, name, recurrence, time_of_day, days_of_week, assignee_user_id, valid_from)
select (j->>'o1')::uuid, (j->>'wtpl')::uuid, 'daily', 'daily', '07:00', '{1,2,3,4,5,6,7}', (j->>'worker')::uuid, '2030-01-01' from fx;
insert into public.walk_schedules(org_id, walk_template_id, name, recurrence, interval_hours, window_start, window_end, days_of_week, assignee_role, valid_from)
select (j->>'o1')::uuid, (j->>'wtpl')::uuid, 'hourly', 'hourly', 2, '06:00', '14:00', '{1}', 'worker', '2030-01-01' from fx;
insert into public.walk_schedules(org_id, walk_template_id, name, recurrence, days_of_week, assignee_team_id, assignee_user_id, valid_from)
select (j->>'o1')::uuid, (j->>'wtpl')::uuid, 'per_shift', 'per_shift', '{1,2,3,4,5,6,7}', null, (j->>'worker')::uuid, '2030-01-01' from fx;
insert into public.walk_schedules(org_id, walk_template_id, name, recurrence, days_of_week, due_window_minutes, assignee_user_id, valid_from)
select (j->>'o1')::uuid, (j->>'wtpl')::uuid, 'before', 'before_production', '{1,2,3,4,5,6,7}', 30, (j->>'worker')::uuid, '2030-01-01' from fx;
insert into public.walk_schedules(org_id, walk_template_id, name, recurrence, time_of_day, day_of_month, assignee_user_id, valid_from)
select (j->>'o1')::uuid, (j->>'wtpl')::uuid, 'monthly', 'monthly', '08:00', 31, (j->>'worker')::uuid, '2030-01-01' from fx;
insert into public.walk_schedules(org_id, walk_template_id, name, recurrence, time_of_day, days_of_week, assignee_user_id, valid_from)
select (j->>'o1')::uuid, (j->>'wtpl')::uuid, 'weekly', 'weekly', '09:00', '{3}', (j->>'worker')::uuid, '2030-01-01' from fx;

-- 2030-01-07 is a Monday. Window: Mon 00:00 .. Sun 24:00 (Warsaw, CET = UTC+1)
create temp table win on commit drop as select '2030-01-07 00:00+01'::timestamptz as f, '2030-01-14 00:00+01'::timestamptz as t;
select is((select count(*)::int from app.schedule_slots((select id from public.walk_schedules where name='daily'), (select f from win), (select t from win))), 7, 'daily: 7 slots per week');
select is((select min(due_start) from app.schedule_slots((select id from public.walk_schedules where name='daily'), (select f from win), (select t from win))),
  '2030-01-07 07:00+01'::timestamptz, 'daily slot respects time zone');
select is((select count(*)::int from app.schedule_slots((select id from public.walk_schedules where name='hourly'), (select f from win), (select t from win))), 5, 'hourly every 2h 06-14 on Monday: 5 slots');
select is((select count(*)::int from app.schedule_slots((select id from public.walk_schedules where name='per_shift'), (select f from win), (select t from win))), 10, 'per shift: 2 shifts x 5 days');
select is((select max(due_end) filter (where due_end < '2030-01-08 00:00+01') from app.schedule_slots((select id from public.walk_schedules where name='before'), (select f from win), (select t from win))),
  '2030-01-07 22:00+01'::timestamptz, 'before production ends at shift start (night shift)');
select is((select count(*)::int from app.schedule_slots((select id from public.walk_schedules where name='weekly'), (select f from win), (select t from win))), 1, 'weekly on Wednesday: 1 slot');
select is((select due_start from app.schedule_slots((select id from public.walk_schedules where name='monthly'), '2030-02-01 00:00+01', '2030-03-01 00:00+01')),
  '2030-02-28 08:00+01'::timestamptz, 'monthly day 31 falls back to last day of February');

select ok(app.generate_walks((select f from win), (select t from win)) > 0, 'walks generated');
select is(app.generate_walks((select f from win), (select t from win)), 0, 'generation is idempotent');
select ok((select random_items <> '{}'::jsonb from public.walks where schedule_id is not null limit 1), 'random extra questions drawn');

-- status maintenance: walk in the past becomes missed and escalates
update public.walks set due_start = now() - interval '5 hours', due_end = now() - interval '3 hours', grace_minutes = 60
 where id = (select (j->>'walk')::uuid from fx);
select ok((app.update_walk_statuses()->>'missed')::int >= 1, 'status job marks missed walks');
select is((select status::text from public.walks where id = (select (j->>'walk')::uuid from fx)), 'missed', 'walk is missed');

-- instruction workflow
select tests.login((select (j->>'hse')::uuid from fx));
insert into public.instructions(org_id, doc_number, title, category) select (j->>'o1')::uuid, 'IB-001', 'Obsługa piły taśmowej', 'hse' from fx;
select lives_ok($$ select public.create_instruction_revision((select id from public.instructions where doc_number = 'IB-001')) $$, 'draft revision created');
update public.instruction_revisions set content = jsonb_set(content, '{steps}', '[{"id":"s1","title":"Załóż okulary"}]')
 where instruction_id = (select id from public.instructions where doc_number = 'IB-001');
select lives_ok($$ select public.submit_instruction_revision((select id from public.instruction_revisions r where r.instruction_id = (select id from public.instructions where doc_number = 'IB-001'))) $$, 'submitted for review');
select throws_ok($$ select public.approve_instruction_revision((select id from public.instruction_revisions r where r.instruction_id = (select id from public.instructions where doc_number = 'IB-001'))) $$,
  '42501', null, 'author cannot approve own HSE instruction (four eyes)');
select tests.login((select (j->>'mgr')::uuid from fx));
select lives_ok($$ select public.approve_instruction_revision((select id from public.instruction_revisions r where r.instruction_id = (select id from public.instructions where doc_number = 'IB-001'))) $$, 'other manager approves');
select throws_ok($$ update public.instruction_revisions set content = '{"steps":[]}' where instruction_id = (select id from public.instructions where doc_number = 'IB-001') $$,
  '42501', null, 'approved revision is immutable');

-- invitations: one-time code
select tests.login((select (j->>'admin')::uuid from fx));
create temp table inv on commit drop as select public.create_invitation((select (j->>'o1')::uuid from fx), null, 'Nowy Pracownik', 'worker') as v;
grant select on inv to authenticated;
reset role;
create temp table newu on commit drop as select tests.create_user('new-' || gen_random_uuid() || '@test.local') as id;
grant select on newu to authenticated;
select tests.login((select id from newu));
select is(public.accept_invitation((select lower(v->>'code') from inv)), (select (j->>'o1')::uuid from fx), 'invitation accepted with one-time code (case-insensitive)');
select throws_ok($$ select public.accept_invitation((select v->>'code' from inv)) $$, '22023', null, 'code cannot be reused');

select * from finish();
rollback;
