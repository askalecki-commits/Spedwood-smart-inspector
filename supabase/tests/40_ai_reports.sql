-- AI-assisted drafts (sticky flag, four eyes, request log) and management reports
begin;
select plan(14);

create temp table fx on commit drop as select tests.fixture() as j;
grant select on fx to authenticated;

-- a non-safety instruction drafted with AI by the manager
select tests.login((select (j->>'mgr')::uuid from fx));
insert into public.instructions(org_id, doc_number, title, category) select (j->>'o1')::uuid, 'AI-001', 'Sprzątanie stanowiska', 'custom' from fx;
select lives_ok($$ select public.create_instruction_revision((select id from public.instructions where doc_number = 'AI-001')) $$, 'draft revision created');
select lives_ok($$ update public.instruction_revisions set ai_generated = true, ai_provider = 'test/model',
                     content = jsonb_set(content, '{steps}', '[{"id":"s1","title":"Odłącz zasilanie"}]')
                   where instruction_id = (select id from public.instructions where doc_number = 'AI-001') $$, 'AI draft saved');
select throws_ok($$ update public.instruction_revisions set ai_generated = false
                    where instruction_id = (select id from public.instructions where doc_number = 'AI-001') $$,
  '42501', null, 'AI flag cannot be removed');
select lives_ok($$ select public.submit_instruction_revision((select id from public.instruction_revisions r where r.instruction_id = (select id from public.instructions where doc_number = 'AI-001'))) $$, 'AI draft submitted');
select throws_ok($$ select public.approve_instruction_revision((select id from public.instruction_revisions r where r.instruction_id = (select id from public.instructions where doc_number = 'AI-001'))) $$,
  '42501', null, 'author cannot approve own AI-assisted draft, even outside safety categories');

-- AI log: manager may log own requests, worker may not; rows are immutable
select lives_ok($$ insert into public.ai_requests(org_id, user_id, kind, model) select (j->>'o1')::uuid, auth.uid(), 'instruction_draft', 'test/model' from fx $$,
  'editor logs own AI request');
select throws_ok($$ insert into public.ai_requests(org_id, user_id, kind, model) select (j->>'o1')::uuid, (j->>'worker')::uuid, 'instruction_draft', 'x' from fx $$,
  '42501', null, 'cannot log a request in the name of someone else');
update public.ai_requests set model = 'changed';
select is((select count(*)::int from public.ai_requests where model = 'changed'), 0, 'AI log cannot be edited');

-- checklist AI flag is sticky too
update public.checklist_templates set ai_generated = true where id = (select (j->>'tpl')::uuid from fx);
select throws_ok($$ update public.checklist_templates set ai_generated = false where id = (select (j->>'tpl')::uuid from fx) $$,
  '42501', null, 'checklist AI flag cannot be removed');

-- reports
select is((select (public.report_summary((j->>'o1')::uuid, now() - interval '7 days', now() + interval '7 days')->'walks'->>'total')::int from fx), 1,
  'manager gets walk totals');
select ok((select public.report_summary((j->>'o1')::uuid, now() - interval '7 days', now() + interval '7 days') ? 'pareto_points' from fx),
  'report contains Pareto data');
select throws_ok($$ select public.report_summary((select (j->>'o1')::uuid from fx), now(), now() - interval '1 day') $$,
  '22023', null, 'invalid period rejected');

select tests.login((select (j->>'worker')::uuid from fx));
select throws_ok($$ select public.report_summary((select (j->>'o1')::uuid from fx), now() - interval '7 days', now()) $$,
  '42501', null, 'worker has no report access');
select tests.login((select (j->>'outsider')::uuid from fx));
select throws_ok($$ select public.report_summary((select (j->>'o1')::uuid from fx), now() - interval '7 days', now()) $$,
  '42501', null, 'other tenant has no report access');

select * from finish();
rollback;
