-- Offline sync of walk results: validation, idempotency, completion rules, issues, anti-fraud flags
begin;
select plan(22);

create temp table fx on commit drop as select tests.fixture() as j;
grant select on fx to authenticated;
create temp table r (k text primary key, v jsonb) on commit drop;
grant all on r to authenticated;

-- helper to build a result
create or replace function pg_temp.res(p_cp text, p_tok text, p_status text, p_answers jsonb, p_extra jsonb default '{}'::jsonb,
                                       p_scan_offset int default 0, p_duration int default 60)
returns jsonb language sql as $$
  select jsonb_build_object('client_uuid', gen_random_uuid(), 'control_point_id', p_cp, 'qr_token', p_tok,
    'scan_method', 'camera', 'scanned_at', now() - interval '20 minutes' + make_interval(secs => p_scan_offset),
    'finished_at', now() - interval '20 minutes' + make_interval(secs => p_scan_offset + p_duration),
    'status', p_status, 'answers', p_answers) || p_extra;
$$;

select tests.login((select (j->>'worker')::uuid from fx));

-- 1. bundle for offline work
select is(jsonb_array_length(public.my_walk_bundle((select (j->>'o1')::uuid from fx), 24)->'walks'), 1, 'bundle contains assigned walk');
select ok(jsonb_array_length(public.my_walk_bundle((select (j->>'o1')::uuid from fx), 24)->'control_points') = 3, 'bundle contains control points');

-- answers: OK + temp 40 + drawn random item = true
insert into r values ('ok_answers', (select jsonb_build_array(
  jsonb_build_object('item_id', j->>'i_ok', 'value', 'ok'),
  jsonb_build_object('item_id', j->>'i_temp', 'value', 40),
  jsonb_build_object('item_id', j->>'i_pool', 'value', true)) from fx));

-- 2. wrong QR token (scanned label of another point)
insert into r select 'wrong', public.sync_walk(jsonb_build_object('walk_id', j->>'walk', 'device_id', 'dev-1', 'platform', 'android',
  'results', jsonb_build_array(pg_temp.res(j->>'cp1', j->>'tok2', 'ok', (select v from r where k='ok_answers'))))) from fx;
select is((select v->'rejected'->0->>'reason' from r where k='wrong'), 'qr_mismatch', 'QR of another point is rejected');

-- 3. manual entry (no camera scan) is rejected
insert into r select 'manual', public.sync_walk(jsonb_build_object('walk_id', j->>'walk',
  'results', jsonb_build_array(pg_temp.res(j->>'cp1', j->>'tok1', 'ok', (select v from r where k='ok_answers'), '{"scan_method":"manual"}')))) from fx;
select is((select v->'rejected'->0->>'reason' from r where k='manual'), 'scan_required', 'result without camera/NFC scan is rejected');

-- 4. missing required answer
insert into r select 'missing', public.sync_walk(jsonb_build_object('walk_id', j->>'walk',
  'results', jsonb_build_array(pg_temp.res(j->>'cp1', j->>'tok1', 'ok', jsonb_build_array(jsonb_build_object('item_id', j->>'i_ok', 'value', 'ok')))))) from fx;
select is((select v->'rejected'->0->>'reason' from r where k='missing'), 'required_answers_missing', 'required answers enforced');

-- 5. OK with out-of-range measurement
insert into r select 'oor', public.sync_walk(jsonb_build_object('walk_id', j->>'walk',
  'results', jsonb_build_array(pg_temp.res(j->>'cp1', j->>'tok1', 'ok', jsonb_build_array(
     jsonb_build_object('item_id', j->>'i_ok', 'value', 'ok'), jsonb_build_object('item_id', j->>'i_temp', 'value', 95),
     jsonb_build_object('item_id', j->>'i_pool', 'value', true)))))) from fx;
select is((select v->'rejected'->0->>'reason' from r where k='oor'), 'ok_with_failed_answers', 'OK status cannot hide failed measurement');

-- 6. NOK without photo / comment
insert into r select 'nokphoto', public.sync_walk(jsonb_build_object('walk_id', j->>'walk',
  'results', jsonb_build_array(pg_temp.res(j->>'cp1', j->>'tok1', 'nok', (select v from r where k='ok_answers'), '{"comment":"Brak osłony"}')))) from fx;
select is((select v->'rejected'->0->>'reason' from r where k='nokphoto'), 'photo_required', 'NOK requires photo');
insert into r select 'nokcomment', public.sync_walk(jsonb_build_object('walk_id', j->>'walk',
  'results', jsonb_build_array(pg_temp.res(j->>'cp1', j->>'tok1', 'nok', (select v from r where k='ok_answers'))))) from fx;
select is((select v->'rejected'->0->>'reason' from r where k='nokcomment'), 'comment_required', 'NOK requires comment');

-- 7. photo outside own tenant folder is rejected
insert into r select 'badpath', public.sync_walk(jsonb_build_object('walk_id', j->>'walk',
  'results', jsonb_build_array(pg_temp.res(j->>'cp1', j->>'tok1', 'nok', (select v from r where k='ok_answers'),
     jsonb_build_object('comment','x','photo_paths', jsonb_build_array((j->>'o2') || '/a.jpg')))))) from fx;
select is((select v->'rejected'->0->>'reason' from r where k='badpath'), 'invalid_photo_path', 'photo path of another tenant rejected');

-- 8. valid OK result for cp1, then idempotent re-send
insert into r select 'p1', pg_temp.res(j->>'cp1', j->>'tok1', 'ok', (select v from r where k='ok_answers'), '{}', 0, 90) from fx;
insert into r select 'ok1', public.sync_walk(jsonb_build_object('walk_id', j->>'walk', 'device_id', 'dev-1', 'platform', 'android',
  'results', jsonb_build_array((select v from r where k='p1')))) from fx;
select is(jsonb_array_length((select v->'accepted' from r where k='ok1')), 1, 'valid result accepted ');
select is((select v->>'walk_status' from r where k='ok1'), 'in_progress', 'walk moves to in_progress');
insert into r select 'ok1again', public.sync_walk(jsonb_build_object('walk_id', j->>'walk',
  'results', jsonb_build_array((select v from r where k='p1')))) from fx;
select is(jsonb_array_length((select v->'accepted' from r where k='ok1again')), 1, 're-sent result acknowledged (idempotent)');
select is((select count(*)::int from public.walk_point_results where walk_id = (select (j->>'walk')::uuid from fx)), 1, 'no duplicate rows');

-- 9. same point from another device with a different client id -> conflict, first record kept
insert into r select 'dup', public.sync_walk(jsonb_build_object('walk_id', j->>'walk',
  'results', jsonb_build_array(pg_temp.res(j->>'cp1', j->>'tok1', 'ok', (select v from r where k='ok_answers'))))) from fx;
select is((select v->'rejected'->0->>'reason' from r where k='dup'), 'point_already_recorded', 'second record of same point rejected');

-- 10. finishing with a required point missing -> incomplete
insert into r select 'fin1', public.sync_walk(jsonb_build_object('walk_id', j->>'walk', 'finish', false,
  'results', jsonb_build_array(pg_temp.res(j->>'cp3', j->>'tok3', 'na', '[]'::jsonb, '{"na_reason":"Remont"}', 100, 30)))) from fx;
select is(jsonb_array_length((select v->'accepted' from r where k='fin1')), 1, 'N/A with reason accepted');

-- org requires at least 80% of expected time (3 points x expected 300 s => 240 s); walk took ~130 s
reset role;
update public.org_settings set min_walk_duration_ratio = 0.8 where org_id = (select (j->>'o1')::uuid from fx);
select tests.login((select (j->>'worker')::uuid from fx));

-- 11. NOK with photo & comment for cp2 (critical) creates issue + notification. 5 s after previous point -> sequence flag
insert into r select 'crit', public.sync_walk(jsonb_build_object('walk_id', j->>'walk', 'finish', true, 'completed_at', now() - interval '15 minutes',
  'results', jsonb_build_array(pg_temp.res(j->>'cp2', j->>'tok2', 'critical', (select v from r where k='ok_answers'),
     jsonb_build_object('comment','Uszkodzona osłona piły','photo_paths', jsonb_build_array((j->>'o1') || '/walks/x.jpg')), 95, 3)))) from fx;
select is((select v->>'walk_status' from r where k='crit'), 'completed', 'all required points done -> completed');

reset role;
select is((select count(*)::int from public.issues where walk_id = (select (j->>'walk')::uuid from fx) and priority = 'critical'), 1,
  'critical result creates a critical issue');
select ok((select number like 'NC-%' from public.issues where walk_id = (select (j->>'walk')::uuid from fx)), 'issue gets a number');
select ok((select count(*) > 0 from public.notifications where type = 'critical_hazard'
           and org_id = (select (j->>'o1')::uuid from fx)), 'critical hazard notification created');
select ok((select flags @> '[{"code":"short_duration"}]' from public.walks where id = (select (j->>'walk')::uuid from fx)),
  'suspiciously short walk flagged');
select ok((select flags @> '[{"code":"point_too_fast"}]' from public.walks where id = (select (j->>'walk')::uuid from fx)),
  'too fast point check flagged');
select ok((select count(*) > 0 from public.devices where device_id = 'dev-1'), 'device last sync recorded');

select * from finish();
rollback;
