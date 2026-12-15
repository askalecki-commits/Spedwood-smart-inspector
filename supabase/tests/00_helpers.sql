-- Test helpers (pgTAP). Loaded first because files run in alphabetical order; each test file
-- runs in its own transaction, so helpers are created in a dedicated schema here and reused.
begin;
create extension if not exists pgtap with schema extensions;
select plan(1);

create schema if not exists tests;
grant usage on schema tests to authenticated, anon;

create or replace function tests.create_user(p_email text, p_name text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := gen_random_uuid();
begin
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
                          raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values (v_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', p_email,
          extensions.crypt('Test-Password-123', extensions.gen_salt('bf')), now(),
          '{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', coalesce(p_name, p_email)), now(), now());
  return v_id;
end $$;

create or replace function tests.login(p_user uuid) returns void
language plpgsql set search_path = '' as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;

-- Builds two isolated organizations with users of different roles, a control point with checklist,
-- a walk template and a walk. Returns ids as jsonb.
create or replace function tests.fixture() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  o1 uuid; o2 uuid; admin uuid; mgr uuid; worker uuid; worker2 uuid; outsider uuid; hse uuid;
  dep uuid; loc uuid; tpl uuid; i_ok uuid; i_temp uuid; i_pool uuid; cp1 uuid; cp2 uuid; cp3 uuid;
  wt uuid; wtpl uuid; walk uuid; tok1 text; tok2 text; tok3 text;
begin
  insert into public.organizations(name, slug) values ('Test Org A', 'test-a-' || substr(md5(random()::text),1,6)) returning id into o1;
  insert into public.organizations(name, slug) values ('Test Org B', 'test-b-' || substr(md5(random()::text),1,6)) returning id into o2;
  admin := tests.create_user('admin-' || o1 || '@test.local', 'Admin A');
  mgr := tests.create_user('mgr-' || o1 || '@test.local', 'Manager A');
  hse := tests.create_user('hse-' || o1 || '@test.local', 'HSE A');
  worker := tests.create_user('worker-' || o1 || '@test.local', 'Worker A');
  worker2 := tests.create_user('worker2-' || o1 || '@test.local', 'Worker A2');
  outsider := tests.create_user('outsider-' || o2 || '@test.local', 'Admin B');
  insert into public.departments(org_id, code, name) values (o1, 'PROD', 'Produkcja') returning id into dep;
  insert into public.memberships(org_id, user_id, role, department_id) values
    (o1, admin, 'company_admin', null), (o1, mgr, 'production_manager', dep), (o1, hse, 'hse_specialist', dep),
    (o1, worker, 'worker', dep), (o1, worker2, 'worker', dep), (o2, outsider, 'company_admin', null);
  insert into public.locations(org_id, code, name, department_id) values (o1, 'H1', 'Hala 1', dep) returning id into loc;
  insert into public.checklist_templates(org_id, name, random_pool_draw) values (o1, 'Kontrola', 1) returning id into tpl;
  insert into public.checklist_items(org_id, template_id, position, question, item_type, required)
    values (o1, tpl, 1, 'Osłony na miejscu?', 'ok_nok', true) returning id into i_ok;
  insert into public.checklist_items(org_id, template_id, position, question, item_type, required, min_value, max_value, unit)
    values (o1, tpl, 2, 'Temperatura oleju', 'temperature', true, 10, 60, '°C') returning id into i_temp;
  insert into public.checklist_items(org_id, template_id, position, question, item_type, required, in_random_pool)
    values (o1, tpl, 3, 'Czy gaśnica jest zaplombowana?', 'yes_no', true, true) returning id into i_pool;
  update public.checklist_items set created_at = now() - interval '1 day' where template_id = tpl;
  insert into public.control_points(org_id, code, name, location_id, department_id, checklist_template_id, expected_duration_seconds)
    values (o1, 'PK-1', 'Piła taśmowa', loc, dep, tpl, 120) returning id into cp1;
  insert into public.control_points(org_id, code, name, location_id, department_id, checklist_template_id, expected_duration_seconds)
    values (o1, 'PK-2', 'Gwoździarka', loc, dep, tpl, 120) returning id into cp2;
  insert into public.control_points(org_id, code, name, location_id, department_id, expected_duration_seconds)
    values (o1, 'PK-3', 'Wyjście ewakuacyjne', loc, dep, 60) returning id into cp3;
  select token into tok1 from public.qr_codes where entity_id = cp1 and status = 'active';
  select token into tok2 from public.qr_codes where entity_id = cp2 and status = 'active';
  select token into tok3 from public.qr_codes where entity_id = cp3 and status = 'active';
  insert into public.walk_types(org_id, code, name) values (o1, 'hse', 'Obchód BHP') returning id into wt;
  insert into public.walk_templates(org_id, walk_type_id, name, enforce_order) values (o1, wt, 'Obchód hali 1', true) returning id into wtpl;
  insert into public.walk_template_points(org_id, template_id, control_point_id, position, required) values
    (o1, wtpl, cp1, 1, true), (o1, wtpl, cp2, 2, true), (o1, wtpl, cp3, 3, false);
  insert into public.walks(org_id, walk_template_id, title, assigned_user_id, due_start, due_end, points_total, random_items)
    values (o1, wtpl, 'Obchód hali 1', worker, now() - interval '30 minutes', now() + interval '90 minutes', 3,
            app.draw_random_items(wtpl)) returning id into walk;
  return jsonb_build_object('o1', o1, 'o2', o2, 'admin', admin, 'mgr', mgr, 'hse', hse, 'worker', worker, 'worker2', worker2,
    'outsider', outsider, 'dep', dep, 'loc', loc, 'tpl', tpl, 'i_ok', i_ok, 'i_temp', i_temp, 'i_pool', i_pool,
    'cp1', cp1, 'cp2', cp2, 'cp3', cp3, 'tok1', tok1, 'tok2', tok2, 'tok3', tok3, 'wt', wt, 'wtpl', wtpl, 'walk', walk);
end $$;

grant execute on function tests.login(uuid) to authenticated, anon;

select ok(true, 'helpers created');
select * from finish();
-- keep helpers for the following test files
commit;
