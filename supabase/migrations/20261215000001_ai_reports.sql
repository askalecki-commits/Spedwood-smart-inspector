-- Migration 20261215000001: AI assistant log, sticky AI flags, management reports.

-- ---------------------------------------------------------------------------
-- AI: once a revision or checklist was AI-assisted it stays marked, so the
-- four-eyes rule in approve_instruction_revision() cannot be bypassed.
-- ---------------------------------------------------------------------------
create or replace function app.sticky_ai_flag() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.ai_generated and not new.ai_generated then
    raise exception 'the AI-assisted flag cannot be removed' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger trg_sticky_ai before update on public.instruction_revisions
  for each row execute function app.sticky_ai_flag();

alter table public.checklist_templates add column ai_generated boolean not null default false;
create trigger trg_sticky_ai before update on public.checklist_templates
  for each row execute function app.sticky_ai_flag();

-- Every AI call is logged (who, what, which model, token usage). No prompt text is stored.
create table public.ai_requests (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('instruction_draft','instruction_translate','checklist_draft')),
  model text not null,
  entity_id uuid,
  ok boolean not null default true,
  input_tokens integer,
  output_tokens integer,
  created_at timestamptz not null default now()
);
create index ai_requests_org_idx on public.ai_requests(org_id, created_at desc);
alter table public.ai_requests enable row level security;
create policy sel on public.ai_requests for select to authenticated
  using (app.has_perm(org_id, 'audit.view') or user_id = auth.uid());
create policy ins on public.ai_requests for insert to authenticated
  with check (user_id = auth.uid() and app.is_member(org_id)
              and (app.has_perm(org_id, 'instructions.edit') or app.has_perm(org_id, 'checklists.manage')));
-- log rows are immutable: no update / delete policies

-- ---------------------------------------------------------------------------
-- Reports: one aggregate call for the reports page and exports.
-- security invoker – RLS decides what the caller can see; reports.view required.
-- ---------------------------------------------------------------------------
create or replace function public.report_summary(p_org uuid, p_from timestamptz, p_to timestamptz, p_department uuid default null)
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare res jsonb;
begin
  if not app.has_perm(p_org, 'reports.view') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_to <= p_from or p_to - p_from > interval '400 days' then
    raise exception 'invalid period' using errcode = '22023';
  end if;
  with w as (
    select w.* from public.walks w
    where w.org_id = p_org and w.due_start >= p_from and w.due_start < p_to and w.status <> 'cancelled'
      and (p_department is null or w.assigned_department_id = p_department
           or exists (select 1 from public.walk_point_results r join public.control_points cp on cp.id = r.control_point_id
                      where r.walk_id = w.id and cp.department_id = p_department))
  ), r as (
    select r.*, cp.code, cp.name as cp_name, cp.department_id, d.name as dept_name
    from public.walk_point_results r
    join public.control_points cp on cp.id = r.control_point_id
    left join public.departments d on d.id = cp.department_id
    where r.org_id = p_org and r.finished_at >= p_from and r.finished_at < p_to
      and (p_department is null or cp.department_id = p_department)
  ), i as (
    select i.*, cp.department_id from public.issues i
    left join public.control_points cp on cp.id = i.control_point_id
    where i.org_id = p_org and i.created_at >= p_from and i.created_at < p_to
      and (p_department is null or cp.department_id = p_department)
  )
  select jsonb_build_object(
    'walks', jsonb_build_object(
      'total', (select count(*) from w),
      'completed', (select count(*) from w where status = 'completed'),
      'incomplete', (select count(*) from w where status = 'incomplete'),
      'missed', (select count(*) from w where status = 'missed'),
      'open', (select count(*) from w where status in ('planned','in_progress')),
      'flagged', (select count(*) from w where jsonb_array_length(flags) > 0)),
    'results', jsonb_build_object(
      'total', (select count(*) from r),
      'ok', (select count(*) from r where status = 'ok'),
      'nok', (select count(*) from r where status in ('nok','needs_repair','critical')),
      'critical', (select count(*) from r where status = 'critical'),
      'na', (select count(*) from r where status in ('na','skipped'))),
    'issues', jsonb_build_object(
      'opened', (select count(*) from i),
      'closed', (select count(*) from i where status in ('resolved','verified','closed')),
      'still_open', (select count(*) from i where status in ('open','in_progress')),
      'overdue', (select count(*) from i where status in ('open','in_progress') and due_at < now()),
      'repeat', (select count(*) from i where is_repeat),
      'avg_close_hours', (select round(avg(extract(epoch from resolved_at - created_at) / 3600)::numeric, 1) from i where resolved_at is not null),
      'by_priority', coalesce((select jsonb_object_agg(priority, n) from (select priority, count(*) n from i group by priority) x), '{}'::jsonb)),
    'pareto_points', coalesce((select jsonb_agg(x order by x.nok desc, x.code) from (
        select code, cp_name as name, count(*) as nok from r where status in ('nok','needs_repair','critical')
        group by code, cp_name order by count(*) desc, code limit 15) x), '[]'::jsonb),
    'pareto_departments', coalesce((select jsonb_agg(x order by x.nok desc) from (
        select coalesce(dept_name, '—') as name, count(*) as nok from r where status in ('nok','needs_repair','critical')
        group by dept_name order by count(*) desc limit 15) x), '[]'::jsonb),
    'weekly', coalesce((select jsonb_agg(x order by x.week) from (
        select to_char(date_trunc('week', finished_at at time zone 'Europe/Warsaw'), 'YYYY-MM-DD') as week,
               count(*) as results,
               count(*) filter (where status in ('nok','needs_repair','critical')) as nok
        from r group by 1) x), '[]'::jsonb),
    'walk_list', coalesce((select jsonb_agg(x order by x.due_start) from (
        select w.title, w.status, w.due_start, w.completed_at, w.points_done, w.points_total, w.nok_count,
               jsonb_array_length(w.flags) as flags, p.full_name as performer
        from w left join public.profiles p on p.id = w.performed_by
        order by w.due_start limit 2000) x), '[]'::jsonb),
    'issue_list', coalesce((select jsonb_agg(x order by x.created_at) from (
        select i.number, i.title, i.priority, i.status, i.created_at, i.due_at, i.resolved_at, i.is_repeat,
               cp.code as point, a.full_name as assignee
        from i left join public.control_points cp on cp.id = i.control_point_id
               left join public.profiles a on a.id = i.assignee_id
        order by i.created_at limit 2000) x), '[]'::jsonb)
  ) into res;
  return res;
end $$;
revoke all on function public.report_summary(uuid, timestamptz, timestamptz, uuid) from public, anon;
grant execute on function public.report_summary(uuid, timestamptz, timestamptz, uuid) to authenticated;
