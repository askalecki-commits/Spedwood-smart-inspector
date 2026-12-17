-- Real organization next to the demo one, "Obchód BHP i ppoż" starter pack, forklift daily check pack, quick add of control points
begin;
select plan(30);

create temp table fx on commit drop as select tests.fixture() as j;
grant select on fx to authenticated;
create temp table ids (k text primary key, v uuid) on commit drop;
grant select, insert, update on ids to authenticated;

-- only a super administrator may create an organization
select tests.login((select (j->>'admin')::uuid from fx));  -- company_admin
select throws_ok($$ select public.create_organization('Firma X') $$, '42501', null, 'company admin cannot create an organization');
reset role;
select set_config('request.jwt.claims', '', true);
update public.memberships set role = 'super_admin' where user_id = (select (j->>'admin')::uuid from fx);
select tests.login((select (j->>'admin')::uuid from fx));
select throws_ok($$ select public.create_organization(' ') $$, '22023', null, 'name is required');
insert into ids select 'org', public.create_organization('SPEDWOOD Sp. z o.o.');
select is((select is_demo from public.organizations where id = (select v from ids where k = 'org')), false, 'new organization is real (not demo)');
select is((select role::text from public.memberships where org_id = (select v from ids where k = 'org') and user_id = auth.uid()), 'super_admin',
  'creator is super administrator of the new organization');
select ok((select slug from public.organizations where id = (select v from ids where k = 'org')) ~ '^spedwood-sp-z-o-o-[0-9a-f]{6}$', 'slug derived from name');

-- pack content
select is((select count(*)::int from public.checklist_templates where org_id = (select v from ids where k = 'org')), 11, '11 point types (10 BHP/ppoż + forklift)');
select ok((select bool_and(ai_generated and code_prefix is not null and default_instruction_id is not null)
           from public.checklist_templates where org_id = (select v from ids where k = 'org')), 'each type: AI flag, code prefix, linked instruction');
select ok((select bool_and(help_text is not null) from public.checklist_items where org_id = (select v from ids where k = 'org')), 'every question has a hint');
select is((select count(*)::int from public.instructions where org_id = (select v from ids where k = 'org') and status = 'in_review'), 12,
  '12 instructions waiting for approval (11 types + walk instruction)');
select ok((select bool_and(r.ai_generated and r.status = 'in_review' and r.created_by is null and r.submitted_by is null)
           from public.instruction_revisions r where r.org_id = (select v from ids where k = 'org')), 'revisions: AI-prepared, in review, no human author');
select is((select count(*)::int from public.walk_templates where org_id = (select v from ids where k = 'org') and name = 'Obchód BHP i ppoż'), 1, 'walk template created');
select is((public.install_hse_fire_pack((select v from ids where k = 'org'))->>'installed')::boolean, false, 'installing again changes nothing');
select is((select count(*)::int from public.checklist_templates where org_id = (select v from ids where k = 'org')), 11, 'still 11 types');

-- forklift daily check pack
select is((select count(*)::int from public.checklist_items i join public.checklist_templates t on t.id = i.template_id
           where t.org_id = (select v from ids where k = 'org') and t.code_prefix = 'WOZ' and i.item_type = 'ok_nok' and i.photo_on_fail), 20,
  'forklift checklist: 20 OK/NOK questions with photo on NOK');
select is((select i.doc_number from public.checklist_templates t join public.instructions i on i.id = t.default_instruction_id
           where t.org_id = (select v from ids where k = 'org') and t.code_prefix = 'WOZ'), 'BHP-WOZ', 'forklift type linked to operator instruction BHP-WOZ');
select ok((select i.category = 'hse' and i.status = 'in_review' and r.ai_generated and r.created_by is null
           from public.instructions i join public.instruction_revisions r on r.instruction_id = i.id
           where i.org_id = (select v from ids where k = 'org') and i.doc_number = 'BHP-WOZ'), 'BHP-WOZ: OHS category, AI-prepared, waiting for a human');
select is((select count(*)::int from public.walk_templates w join public.walk_types t on t.id = w.walk_type_id
           where w.org_id = (select v from ids where k = 'org') and w.name = 'Codzienna obsługa wózka widłowego' and t.code = 'forklift_daily'), 1,
  'forklift daily walk template created');
select is((public.install_forklift_pack((select v from ids where k = 'org'))->>'installed')::boolean, false, 'installing forklift pack again changes nothing');

-- demo / other organization untouched
select is((select count(*)::int from public.checklist_templates where org_id = (select (j->>'o1')::uuid from fx)), 1, 'existing organization unchanged');

-- quick add
insert into ids select 'gas', id from public.checklist_templates where org_id = (select v from ids where k = 'org') and code_prefix = 'GAS';
insert into ids select 'route', id from public.walk_templates where org_id = (select v from ids where k = 'org') and name = 'Obchód BHP i ppoż';
select is(cardinality(public.quick_add_control_points((select v from ids where k = 'org'), (select v from ids where k = 'gas'),
  array['Gaśnica przy bramie 1', '  ', 'Gaśnica przy biurze'], 'Hala palet', (select v from ids where k = 'route'))), 2, 'two points created (blank line skipped)');
select results_eq($$ select code from public.control_points where org_id = (select v from ids where k = 'org') order by code $$,
  $$ values ('GAS-01'), ('GAS-02') $$, 'codes numbered per type');
select ok((select bool_and(instruction_id = (select default_instruction_id from public.checklist_templates where id = (select v from ids where k = 'gas'))
                           and expected_duration_seconds = 60 and location_id is not null)
           from public.control_points where org_id = (select v from ids where k = 'org')), 'points linked to instruction, duration, location');
select is((select count(*)::int from public.qr_codes where org_id = (select v from ids where k = 'org') and entity_type = 'control_point' and status = 'active'), 2,
  'QR code issued for each point');
select is(cardinality(public.quick_add_control_points((select v from ids where k = 'org'), (select v from ids where k = 'gas'),
  array['Gaśnica magazyn'], 'hala PALET', (select v from ids where k = 'route'))), 1, 'third point');
select results_eq($$ select cp.code from public.walk_template_points p join public.control_points cp on cp.id = p.control_point_id
                     where p.template_id = (select v from ids where k = 'route') order by p.position $$,
  $$ values ('GAS-01'), ('GAS-02'), ('GAS-03') $$, 'points appended to the route in order');
select is((select count(*)::int from public.locations where org_id = (select v from ids where k = 'org')), 1, 'location reused (case-insensitive)');

-- approval: a human approves the AI-prepared instruction (never automatic)
select lives_ok($$ select public.approve_instruction_revision((select r.id from public.instruction_revisions r join public.instructions i on i.id = r.instruction_id
                    where i.org_id = (select v from ids where k = 'org') and i.doc_number = 'BHP-GAS')) $$, 'human approves the pack instruction');

-- other users cannot use the new organization
select tests.login((select (j->>'outsider')::uuid from fx));
select throws_ok($$ select public.quick_add_control_points((select v from ids where k = 'org'), (select v from ids where k = 'gas'), array['X1']) $$,
  '42501', null, 'non-member cannot add points');
select throws_ok($$ select public.install_hse_fire_pack((select v from ids where k = 'org')) $$, '42501', null, 'non-member cannot install the pack');
select throws_ok($$ select public.install_forklift_pack((select v from ids where k = 'org')) $$, '42501', null, 'non-member cannot install the forklift pack');

select * from finish();
rollback;
