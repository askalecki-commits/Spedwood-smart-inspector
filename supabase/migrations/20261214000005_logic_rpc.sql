-- Migration 005: business logic. Audit log, notifications, schedule engine, status updates,
-- walk sync (offline upload with server-side validation, idempotency, anti-fraud), instruction workflow,
-- invitations, dashboard.

-- ===========================================================================
-- Audit log (append-only)
-- ===========================================================================
create table public.audit_log (
  id bigint generated always as identity primary key,
  org_id uuid references public.organizations(id) on delete cascade,
  actor_id uuid,
  action text not null,
  table_name text,
  record_id uuid,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);
create index audit_org_idx on public.audit_log(org_id, created_at desc);
alter table public.audit_log enable row level security;
create policy sel on public.audit_log for select to authenticated using (app.has_perm(org_id, 'audit.view'));

create or replace function app.audit_row() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_old jsonb := case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) end;
  v_new jsonb := case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) end;
  v_org uuid;
  v_id uuid;
begin
  if tg_op = 'UPDATE' and v_old - 'updated_at' = v_new - 'updated_at' then
    return null;
  end if;
  v_org := coalesce((v_new->>'org_id')::uuid, (v_old->>'org_id')::uuid,
                    case when tg_table_name = 'organizations' then coalesce((v_new->>'id')::uuid, (v_old->>'id')::uuid) end);
  begin
    v_id := coalesce((v_new->>'id')::uuid, (v_old->>'id')::uuid);
  exception when others then v_id := null;
  end;
  insert into public.audit_log(org_id, actor_id, action, table_name, record_id, old_data, new_data)
  values (v_org, auth.uid(), lower(tg_op), tg_table_name, v_id, v_old, v_new);
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array['organizations','org_settings','memberships','invitations','departments','locations','assets',
    'instructions','instruction_revisions','checklist_templates','checklist_items','control_points','qr_codes',
    'walk_types','walk_templates','walk_template_points','walk_schedules','walks','walk_point_results','issues','teams','shifts']
  loop
    execute format('create trigger trg_audit after insert or update or delete on public.%I for each row execute function app.audit_row()', t);
  end loop;
end $$;

create or replace function app.audit_event(p_org uuid, p_action text, p_table text, p_record uuid, p_data jsonb)
returns void language sql security definer set search_path = '' as $$
  insert into public.audit_log(org_id, actor_id, action, table_name, record_id, new_data)
  values (p_org, auth.uid(), p_action, p_table, p_record, p_data);
$$;

-- ===========================================================================
-- Notifications (localized titles; push delivery handled by the notify-dispatch edge function)
-- ===========================================================================
create or replace function app.tr(p_lang public.app_language, p_key text) returns text
language sql immutable set search_path = '' as $$
  select coalesce(
    ('{
      "walk_upcoming":   {"pl":"Zbliża się termin obchodu","en":"Walk due soon","uk":"Наближається термін обходу","de":"Rundgang bald fällig"},
      "walk_overdue":    {"pl":"Obchód opóźniony","en":"Walk overdue","uk":"Обхід прострочено","de":"Rundgang überfällig"},
      "walk_missed":     {"pl":"Obchód niewykonany","en":"Walk missed","uk":"Обхід не виконано","de":"Rundgang nicht durchgeführt"},
      "walk_assigned":   {"pl":"Przydzielono obchód","en":"Walk assigned","uk":"Призначено обхід","de":"Rundgang zugewiesen"},
      "nonconformity":   {"pl":"Wykryto niezgodność","en":"Non-conformity detected","uk":"Виявлено невідповідність","de":"Abweichung festgestellt"},
      "critical_hazard": {"pl":"ZAGROŻENIE KRYTYCZNE","en":"CRITICAL HAZARD","uk":"КРИТИЧНА НЕБЕЗПЕКА","de":"KRITISCHE GEFAHR"},
      "issue_assigned":  {"pl":"Przypisano zgłoszenie","en":"Issue assigned","uk":"Призначено звернення","de":"Meldung zugewiesen"},
      "issue_overdue":   {"pl":"Przekroczony termin zgłoszenia","en":"Issue overdue","uk":"Прострочене звернення","de":"Meldung überfällig"},
      "issue_escalated": {"pl":"Eskalacja zgłoszenia","en":"Issue escalated","uk":"Ескалація звернення","de":"Meldung eskaliert"},
      "instruction_review": {"pl":"Instrukcja do zatwierdzenia","en":"Instruction awaiting approval","uk":"Інструкція на затвердження","de":"Anweisung zur Freigabe"},
      "instruction_published": {"pl":"Opublikowano nową wersję instrukcji","en":"New instruction revision published","uk":"Опубліковано нову версію інструкції","de":"Neue Anweisungsversion veröffentlicht"}
    }'::jsonb -> p_key ->> p_lang::text),
    p_key);
$$;

create or replace function app.notify(p_org uuid, p_user uuid, p_type text, p_body text,
                                      p_entity_type text, p_entity_id uuid, p_data jsonb default '{}'::jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare v_lang public.app_language;
begin
  if p_user is null then return; end if;
  if not exists (select 1 from public.memberships where org_id = p_org and user_id = p_user and active) then return; end if;
  select language into v_lang from public.profiles where id = p_user;
  insert into public.notifications(org_id, user_id, type, title, body, entity_type, entity_id, data)
  values (p_org, p_user, p_type, app.tr(coalesce(v_lang,'pl'), p_type), p_body, p_entity_type, p_entity_id, coalesce(p_data,'{}'::jsonb));
end $$;

-- Managers to be informed about a department (fallback: company admins)
create or replace function app.supervisors(p_org uuid, p_department uuid) returns setof uuid
language sql stable security definer set search_path = '' as $$
  with dept as (
    select m.user_id from public.memberships m
    where m.org_id = p_org and m.active and p_department is not null and m.department_id = p_department
      and m.role in ('production_manager','maintenance_manager','hse_specialist','quality_specialist','shift_leader','operations_director')
  )
  select user_id from dept
  union
  select m.user_id from public.memberships m
  where m.org_id = p_org and m.active and m.role in ('company_admin','operations_director')
    and not exists (select 1 from dept);
$$;

-- ===========================================================================
-- Schedule engine
-- ===========================================================================
create or replace function app.draw_random_items(p_template_id uuid) returns jsonb
language sql volatile security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(x.cp_id, x.items), '{}'::jsonb)
  from (
    select wtp.control_point_id as cp_id,
           (select coalesce(jsonb_agg(ci.id), '[]'::jsonb) from (
              select ci.id from public.checklist_items ci
              where ci.template_id = ct.id and ci.in_random_pool
              order by random() limit ct.random_pool_draw) ci) as items
    from public.walk_template_points wtp
    join public.control_points cp on cp.id = wtp.control_point_id
    join public.checklist_templates ct on ct.id = cp.checklist_template_id
    where wtp.template_id = p_template_id and ct.random_pool_draw > 0
  ) x;
$$;

-- Compute candidate slots (due_start, due_end) of one schedule in [p_from, p_to)
create or replace function app.schedule_slots(p_schedule_id uuid, p_from timestamptz, p_to timestamptz)
returns table (due_start timestamptz, due_end timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare
  s public.walk_schedules;
  d date;
  t time;
  sh record;
  v_start timestamptz;
  v_end timestamptz;
  v_shift_start timestamptz;
  v_shift_end timestamptz;
  v_last_dom int;
begin
  select * into s from public.walk_schedules where id = p_schedule_id;
  if not found or not s.active or s.recurrence = 'ad_hoc' then return; end if;

  for d in select generate_series((p_from at time zone s.timezone)::date - 1, (p_to at time zone s.timezone)::date, interval '1 day')::date loop
    continue when d < s.valid_from or (s.valid_to is not null and d > s.valid_to);
    continue when not (extract(isodow from d)::smallint = any(s.days_of_week)) and s.recurrence <> 'monthly';

    if s.recurrence = 'hourly' then
      t := s.window_start;
      loop
        v_start := (d + t) at time zone s.timezone;
        due_start := v_start; due_end := v_start + make_interval(mins => s.due_window_minutes);
        if due_start >= p_from and due_start < p_to then return next; end if;
        exit when t + make_interval(hours => s.interval_hours) > s.window_end
               or t + make_interval(hours => s.interval_hours) < t; -- wrapped past midnight
        t := t + make_interval(hours => s.interval_hours);
      end loop;

    elsif s.recurrence in ('daily','weekdays','weekly') then
      v_start := (d + s.time_of_day) at time zone s.timezone;
      due_start := v_start; due_end := v_start + make_interval(mins => s.due_window_minutes);
      if due_start >= p_from and due_start < p_to then return next; end if;

    elsif s.recurrence = 'monthly' then
      v_last_dom := extract(day from (date_trunc('month', d) + interval '1 month - 1 day'))::int;
      if extract(day from d)::int = least(s.day_of_month, v_last_dom) then
        v_start := (d + s.time_of_day) at time zone s.timezone;
        due_start := v_start; due_end := v_start + make_interval(mins => s.due_window_minutes);
        if due_start >= p_from and due_start < p_to then return next; end if;
      end if;

    else -- per_shift, before_production, after_production
      for sh in
        select * from public.shifts x
        where x.org_id = s.org_id and x.active
          and (s.shift_id is null or x.id = s.shift_id)
          and (s.recurrence = 'per_shift' or x.is_production)
          and extract(isodow from d)::smallint = any(x.days_of_week)
      loop
        v_shift_start := (d + sh.start_time) at time zone s.timezone;
        v_shift_end := (case when sh.end_time <= sh.start_time then d + 1 else d end + sh.end_time) at time zone s.timezone;
        if s.recurrence = 'per_shift' then
          due_start := v_shift_start + make_interval(mins => s.offset_minutes);
          due_end := due_start + make_interval(mins => s.due_window_minutes);
        elsif s.recurrence = 'before_production' then
          due_end := v_shift_start + make_interval(mins => s.offset_minutes);
          due_start := due_end - make_interval(mins => s.due_window_minutes);
        else
          due_start := v_shift_end + make_interval(mins => s.offset_minutes);
          due_end := due_start + make_interval(mins => s.due_window_minutes);
        end if;
        if due_start >= p_from and due_start < p_to then return next; end if;
      end loop;
    end if;
  end loop;
end $$;

-- Materialize walk instances for all active schedules (idempotent). Called by pg_cron.
create or replace function app.generate_walks(p_from timestamptz default now(), p_to timestamptz default now() + interval '48 hours',
                                              p_org uuid default null)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  s public.walk_schedules;
  slot record;
  n integer := 0;
  v_id uuid;
  v_title text;
  v_points integer;
begin
  for s in select * from public.walk_schedules ws
           where ws.active and ws.recurrence <> 'ad_hoc' and (p_org is null or ws.org_id = p_org)
             and exists (select 1 from public.walk_templates wt where wt.id = ws.walk_template_id and wt.active)
  loop
    select wt.name into v_title from public.walk_templates wt where wt.id = s.walk_template_id;
    select count(*) into v_points from public.walk_template_points where template_id = s.walk_template_id;
    for slot in select * from app.schedule_slots(s.id, p_from, p_to) loop
      insert into public.walks(org_id, walk_template_id, schedule_id, title, due_start, due_end, grace_minutes,
                               assigned_user_id, assigned_team_id, assigned_role, assigned_department_id, assigned_shift_id,
                               escalate_to_user_id, random_items, points_total)
      values (s.org_id, s.walk_template_id, s.id, v_title, slot.due_start, slot.due_end, s.grace_minutes,
              s.assignee_user_id, s.assignee_team_id, s.assignee_role, s.assignee_department_id, s.assignee_shift_id,
              s.escalate_to_user_id, app.draw_random_items(s.walk_template_id), v_points)
      on conflict (schedule_id, due_start) do nothing
      returning id into v_id;
      if v_id is not null then n := n + 1; v_id := null; end if;
    end loop;
  end loop;
  return n;
end $$;

-- Manual trigger for managers
create or replace function public.generate_walks_now(p_org uuid, p_hours integer default 48)
returns integer language plpgsql security definer set search_path = '' as $$
begin
  if not app.has_perm(p_org, 'walks.manage') then raise exception 'not allowed' using errcode = '42501'; end if;
  return app.generate_walks(now(), now() + make_interval(hours => least(greatest(p_hours, 1), 24*31)), p_org);
end $$;

-- Ad-hoc walk ordered by a supervisor
create or replace function public.create_adhoc_walk(p_template_id uuid, p_assignee uuid, p_due_start timestamptz,
                                                    p_due_end timestamptz, p_note text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare t public.walk_templates; v_id uuid;
begin
  select * into t from public.walk_templates where id = p_template_id;
  if not found or not app.has_perm(t.org_id, 'walks.manage') then raise exception 'not allowed' using errcode = '42501'; end if;
  if not exists (select 1 from public.memberships where org_id = t.org_id and user_id = p_assignee and active) then
    raise exception 'assignee is not an active member' using errcode = '22023';
  end if;
  insert into public.walks(org_id, walk_template_id, title, is_adhoc, note, assigned_user_id, due_start, due_end,
                           random_items, points_total, created_by, escalate_to_user_id)
  values (t.org_id, t.id, t.name, true, p_note, p_assignee, p_due_start, p_due_end, app.draw_random_items(t.id),
          (select count(*) from public.walk_template_points where template_id = t.id), auth.uid(), auth.uid())
  returning id into v_id;
  perform app.notify(t.org_id, p_assignee, 'walk_assigned', t.name, 'walk', v_id);
  return v_id;
end $$;

-- Status maintenance + time based notifications. Called by pg_cron every 5 minutes.
create or replace function app.update_walk_statuses() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare w record; u uuid; n_up int := 0; n_over int := 0; n_missed int := 0;
begin
  -- upcoming
  for w in select wk.* , os.upcoming_walk_notice_minutes from public.walks wk join public.org_settings os on os.org_id = wk.org_id
           where wk.status = 'planned' and wk.notified_upcoming_at is null
             and wk.due_start - make_interval(mins => os.upcoming_walk_notice_minutes) <= now() and wk.due_end > now()
  loop
    for u in select app.walk_assignees(w.id) loop
      perform app.notify(w.org_id, u, 'walk_upcoming', w.title || ' – ' || to_char(w.due_start at time zone 'Europe/Warsaw', 'HH24:MI'), 'walk', w.id);
    end loop;
    update public.walks set notified_upcoming_at = now() where id = w.id;
    n_up := n_up + 1;
  end loop;

  -- overdue (past due_end, still within grace)
  for w in select * from public.walks
           where status in ('planned','in_progress') and notified_overdue_at is null and due_end < now()
  loop
    for u in select app.walk_assignees(w.id) union select w.escalate_to_user_id loop
      perform app.notify(w.org_id, u, 'walk_overdue', w.title, 'walk', w.id);
    end loop;
    update public.walks set notified_overdue_at = now() where id = w.id;
    n_over := n_over + 1;
  end loop;

  -- missed (never started, grace elapsed)
  for w in select * from public.walks
           where status = 'planned' and due_end + make_interval(mins => grace_minutes) < now()
  loop
    update public.walks set status = 'missed' where id = w.id;
    for u in select w.escalate_to_user_id union select app.supervisors(w.org_id, w.assigned_department_id) loop
      perform app.notify(w.org_id, u, 'walk_missed', w.title, 'walk', w.id);
    end loop;
    n_missed := n_missed + 1;
  end loop;

  return jsonb_build_object('upcoming', n_up, 'overdue', n_over, 'missed', n_missed);
end $$;

-- Overdue issues: notify and escalate one level per escalation period
create or replace function app.escalate_issues() returns integer
language plpgsql security definer set search_path = '' as $$
declare i record; u uuid; n int := 0;
begin
  for i in select iss.*, os.issue_escalation_hours, l.department_id as dept
           from public.issues iss
           join public.org_settings os on os.org_id = iss.org_id
           left join public.locations l on l.id = iss.location_id
           where iss.status in ('open','in_progress') and iss.due_at < now()
             and (iss.escalated_at is null or iss.escalated_at < now() - make_interval(hours => os.issue_escalation_hours))
  loop
    update public.issues set escalation_level = escalation_level + 1, escalated_at = now() where id = i.id;
    perform app.notify(i.org_id, i.assignee_id, 'issue_overdue', i.number || ': ' || i.title, 'issue', i.id);
    for u in select app.supervisors(i.org_id, i.dept) loop
      perform app.notify(i.org_id, u, 'issue_escalated', i.number || ': ' || i.title, 'issue', i.id,
                         jsonb_build_object('level', i.escalation_level + 1));
    end loop;
    n := n + 1;
  end loop;
  return n;
end $$;

-- ===========================================================================
-- Checklist evaluation (server-side validation and scoring)
-- ===========================================================================
create or replace function app.answer_passed(p_item jsonb, p_value jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare v numeric;
begin
  if p_value is null or p_value = 'null'::jsonb then return null; end if;
  case p_item->>'item_type'
    when 'yes_no' then return p_value = 'true'::jsonb or p_value = '"yes"'::jsonb;
    when 'ok_nok' then return p_value = '"ok"'::jsonb;
    when 'number','temperature','pressure','dimension' then
      begin v := (p_value #>> '{}')::numeric; exception when others then return false; end;
      return (p_item->>'min_value' is null or v >= (p_item->>'min_value')::numeric)
         and (p_item->>'max_value' is null or v <= (p_item->>'max_value')::numeric);
    when 'rating' then
      begin v := (p_value #>> '{}')::numeric; exception when others then return false; end;
      return p_item->>'min_value' is null or v >= (p_item->>'min_value')::numeric;
    else return null;
  end case;
end $$;

-- Returns {score, failed, missing_required:[ids], evaluated:[{item_id,value,passed}]}
create or replace function app.evaluate_answers(p_items jsonb, p_answers jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare
  it jsonb; ans jsonb; val jsonb; passed boolean; visible boolean; cond jsonb;
  total numeric := 0; got numeric := 0; failed int := 0;
  missing jsonb := '[]'::jsonb; evaluated jsonb := '[]'::jsonb;
  amap jsonb := '{}'::jsonb;
begin
  for ans in select * from jsonb_array_elements(coalesce(p_answers,'[]'::jsonb)) loop
    amap := amap || jsonb_build_object(ans->>'item_id', ans->'value');
  end loop;
  for it in select * from jsonb_array_elements(coalesce(p_items,'[]'::jsonb)) loop
    cond := it->'condition';
    visible := cond is null or cond = 'null'::jsonb or (amap -> (cond->>'item_id')) = (cond->'equals');
    continue when not visible;
    val := amap -> (it->>'id');
    if (val is null or val = 'null'::jsonb or val = '""'::jsonb or val = '[]'::jsonb) then
      if coalesce((it->>'required')::boolean, false) then missing := missing || to_jsonb(it->>'id'); end if;
      continue;
    end if;
    passed := app.answer_passed(it, val);
    evaluated := evaluated || jsonb_build_object('item_id', it->>'id', 'value', val, 'passed', passed);
    if passed is not null then
      total := total + coalesce((it->>'weight')::numeric, 1);
      if passed then got := got + coalesce((it->>'weight')::numeric, 1); else failed := failed + 1; end if;
    end if;
  end loop;
  return jsonb_build_object('score', case when total > 0 then round(got * 100 / total, 1) end,
                            'failed', failed, 'missing_required', missing, 'evaluated', evaluated);
end $$;

-- Checklist items applicable for a control point within a walk (base items + drawn random items)
create or replace function app.walk_point_items(p_walk_id uuid, p_cp_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(ci) order by ci.in_random_pool, ci.position), '[]'::jsonb)
  from public.walks w
  join public.control_points cp on cp.id = p_cp_id
  join public.checklist_items ci on ci.template_id = cp.checklist_template_id
  where w.id = p_walk_id
    and (not ci.in_random_pool or (w.random_items -> p_cp_id::text) ? ci.id::text);
$$;

-- ===========================================================================
-- Anti-fraud evaluation of a walk. Heuristics only – a static QR code can be copied,
-- so these flags indicate risk, they do not prove presence or absence.
-- ===========================================================================
create or replace function app.evaluate_walk_flags(p_walk_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  w public.walks; t public.walk_templates; s public.org_settings;
  flags jsonb := '[]'::jsonb;
  v_expected numeric; v_actual numeric;
  r record; prev record; v_first boolean := true;
  v_last_pos int := -1;
begin
  select * into w from public.walks where id = p_walk_id;
  select * into t from public.walk_templates where id = w.walk_template_id;
  select * into s from public.org_settings where org_id = w.org_id;

  -- 1. suspiciously short total duration
  select coalesce(t.min_duration_seconds, sum(cp.expected_duration_seconds) * s.min_walk_duration_ratio)
    into v_expected
    from public.walk_point_results res join public.control_points cp on cp.id = res.control_point_id
   where res.walk_id = w.id and res.status <> 'skipped';
  select extract(epoch from max(finished_at) - min(scanned_at)) into v_actual
    from public.walk_point_results where walk_id = w.id and status <> 'skipped';
  if v_expected is not null and v_actual is not null and v_actual < v_expected then
    flags := flags || jsonb_build_object('code','short_duration','severity','warning',
                       'details', jsonb_build_object('actual_s', round(v_actual), 'expected_min_s', round(v_expected)));
  end if;

  for r in
    select res.*, wtp.position, coalesce(jsonb_array_length(res.checklist_snapshot),0) as n_items, q.status as qr_status, q.revoked_at
    from public.walk_point_results res
    left join public.walk_template_points wtp on wtp.template_id = w.walk_template_id and wtp.control_point_id = res.control_point_id
    left join public.qr_codes q on q.id = res.qr_code_id
    where res.walk_id = w.id and res.status <> 'skipped'
    order by res.scanned_at nulls last
  loop
    -- 2. point checked too fast
    if r.n_items > 0 and r.scanned_at is not null and r.finished_at is not null
       and extract(epoch from r.finished_at - r.scanned_at) < s.min_point_seconds then
      flags := flags || jsonb_build_object('code','point_too_fast','severity','warning','control_point_id', r.control_point_id,
                         'details', jsonb_build_object('seconds', round(extract(epoch from r.finished_at - r.scanned_at))));
    end if;
    -- 3. implausibly short time between consecutive points
    if not v_first then
      if prev.finished_at is not null and r.scanned_at is not null
         and extract(epoch from r.scanned_at - prev.finished_at) < s.min_seconds_between_points then
        flags := flags || jsonb_build_object('code','implausible_sequence','severity','warning','control_point_id', r.control_point_id,
                           'details', jsonb_build_object('seconds_between', round(extract(epoch from r.scanned_at - prev.finished_at)),
                                                         'previous_point', prev.control_point_id));
      end if;
    end if;
    -- 4. order violated
    if t.enforce_order and r.position is not null and r.position < v_last_pos then
      flags := flags || jsonb_build_object('code','out_of_order','severity','info','control_point_id', r.control_point_id);
    end if;
    -- 5. QR revoked before scanning (e.g. a photographed copy of an old label)
    if r.qr_status = 'revoked' and r.revoked_at is not null and r.scanned_at > r.revoked_at then
      flags := flags || jsonb_build_object('code','revoked_qr','severity','critical','control_point_id', r.control_point_id);
    end if;
    -- 6. device clock ahead of server
    if r.finished_at > r.received_at + interval '5 minutes' then
      flags := flags || jsonb_build_object('code','clock_skew','severity','info','control_point_id', r.control_point_id);
    end if;
    -- 7. check performed outside planned window
    if r.finished_at < w.due_start - interval '1 hour' or r.finished_at > w.due_end + make_interval(mins => w.grace_minutes) then
      flags := flags || jsonb_build_object('code','outside_window','severity','info','control_point_id', r.control_point_id);
    end if;
    v_last_pos := greatest(v_last_pos, coalesce(r.position, v_last_pos));
    prev := r; v_first := false;
  end loop;
  return flags;
end $$;

-- ===========================================================================
-- Auto-create issue for NOK / needs repair / critical results
-- ===========================================================================
create or replace function app.result_after_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
declare cp public.control_points; v_issue uuid; v_prio public.issue_priority; u uuid; v_title text;
begin
  if new.status not in ('nok','needs_repair','critical') then return null; end if;
  if exists (select 1 from public.issues where result_id = new.id) then return null; end if;
  select * into cp from public.control_points where id = new.control_point_id;
  v_prio := case new.status when 'critical' then 'critical' when 'needs_repair' then 'high' else 'medium' end;
  v_title := cp.code || ' ' || cp.name || ': ' || case new.status when 'critical' then 'zagrożenie krytyczne'
                                                   when 'needs_repair' then 'wymaga naprawy' else 'niezgodność' end;
  insert into public.issues(org_id, title, description, priority, source, location_id, control_point_id, asset_id,
                            walk_id, result_id, reporter_id, assignee_id, photos_before)
  values (new.org_id, v_title, new.comment, v_prio, 'walk', cp.location_id, cp.id, cp.asset_id,
          new.walk_id, new.id, new.performed_by, cp.responsible_user_id, new.photo_paths)
  returning id into v_issue;
  for u in select cp.responsible_user_id union select app.supervisors(new.org_id, cp.department_id) loop
    perform app.notify(new.org_id, u, case when new.status = 'critical' then 'critical_hazard' else 'nonconformity' end,
                       v_title, 'issue', v_issue, jsonb_build_object('walk_id', new.walk_id, 'control_point_id', cp.id));
  end loop;
  return null;
end $$;
create trigger trg_result_issue after insert on public.walk_point_results
  for each row execute function app.result_after_insert();

create or replace function app.issue_after_assign() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.assignee_id is not null and (tg_op = 'INSERT' or new.assignee_id is distinct from old.assignee_id)
     and new.assignee_id is distinct from auth.uid() then
    perform app.notify(new.org_id, new.assignee_id, 'issue_assigned', new.number || ': ' || new.title, 'issue', new.id);
  end if;
  return null;
end $$;
create trigger trg_issue_assign after insert or update of assignee_id on public.issues
  for each row execute function app.issue_after_assign();

-- ===========================================================================
-- Offline sync of a walk. Idempotent (client_uuid), validates everything server-side,
-- returns per-result acceptance so the device can keep rejected items in its outbox.
-- payload: { walk_id, device_id, platform, app_version, pending_items,
--            results: [{client_uuid, control_point_id, qr_token, scan_method, scanned_at, started_at, finished_at,
--                       status, na_reason, skip_reason, comment, answers, photo_paths, geo}],
--            finish: bool, completed_at }
-- ===========================================================================
create or replace function public.sync_walk(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  w public.walks;
  s public.org_settings;
  r jsonb;
  cp public.control_points;
  q public.qr_codes;
  v_items jsonb; v_eval jsonb;
  v_status public.point_result_status;
  v_scanned timestamptz; v_started timestamptz; v_finished timestamptz;
  v_photos text[];
  accepted jsonb := '[]'::jsonb; rejected jsonb := '[]'::jsonb;
  v_reason text;
  v_existing public.walk_point_results;
  v_missing int; v_flags jsonb; v_final public.walk_status;
begin
  if v_uid is null then raise exception 'authentication required' using errcode = '42501'; end if;
  select * into w from public.walks where id = (p->>'walk_id')::uuid for update;
  if not found then raise exception 'walk not found' using errcode = 'P0002'; end if;
  if not app.can_execute_walk(w.id) then raise exception 'not allowed' using errcode = '42501'; end if;
  if w.status = 'cancelled' then raise exception 'walk cancelled' using errcode = '22023'; end if;
  select * into s from public.org_settings where org_id = w.org_id;

  for r in select * from jsonb_array_elements(coalesce(p->'results','[]'::jsonb)) loop
    v_reason := null;
    begin
      -- idempotency: identical client_uuid already stored
      select * into v_existing from public.walk_point_results where client_uuid = (r->>'client_uuid')::uuid;
      if found then
        if v_existing.walk_id <> w.id then v_reason := 'client_uuid_conflict'; raise exception using errcode = 'P0001'; end if;
        accepted := accepted || to_jsonb(r->>'client_uuid');
        continue;
      end if;

      select * into cp from public.control_points
       where id = (r->>'control_point_id')::uuid and org_id = w.org_id;
      if not found or not exists (select 1 from public.walk_template_points
                                  where template_id = w.walk_template_id and control_point_id = cp.id) then
        v_reason := 'point_not_in_walk'; raise exception using errcode = 'P0001';
      end if;

      v_status := (r->>'status')::public.point_result_status;
      v_scanned := (r->>'scanned_at')::timestamptz;
      v_started := coalesce((r->>'started_at')::timestamptz, v_scanned);
      v_finished := (r->>'finished_at')::timestamptz;
      v_photos := coalesce(array(select jsonb_array_elements_text(coalesce(r->'photo_paths','[]'::jsonb))), '{}');

      if exists (select 1 from unnest(v_photos) x where split_part(x, '/', 1) <> w.org_id::text) then
        v_reason := 'invalid_photo_path'; raise exception using errcode = 'P0001';
      end if;

      if v_status = 'skipped' then
        if coalesce(trim(r->>'skip_reason'),'') = '' then v_reason := 'skip_reason_required'; raise exception using errcode = 'P0001'; end if;
        q := null;
      else
        -- physical scan is mandatory: QR from the in-app camera (or NFC in the future), never typed/imported
        if coalesce(r->>'scan_method','') not in ('camera','nfc') then
          v_reason := 'scan_required'; raise exception using errcode = 'P0001';
        end if;
        select * into q from public.qr_codes where token = r->>'qr_token' and org_id = w.org_id;
        if not found or q.entity_type <> 'control_point' or q.entity_id <> cp.id then
          v_reason := 'qr_mismatch'; raise exception using errcode = 'P0001';
        end if;
        if q.status = 'revoked' and q.revoked_at < coalesce(v_scanned, now()) - interval '24 hours' then
          v_reason := 'qr_revoked'; raise exception using errcode = 'P0001';
        end if;
        if v_scanned is null or v_finished is null then v_reason := 'timestamps_required'; raise exception using errcode = 'P0001'; end if;
        if v_finished < v_scanned then v_reason := 'invalid_timestamps'; raise exception using errcode = 'P0001'; end if;
        if v_status = 'na' and coalesce(trim(r->>'na_reason'),'') = '' then
          v_reason := 'na_reason_required'; raise exception using errcode = 'P0001';
        end if;
        if v_status in ('nok','needs_repair','critical') then
          if cp.require_comment_on_nok and coalesce(trim(r->>'comment'),'') = '' then
            v_reason := 'comment_required'; raise exception using errcode = 'P0001';
          end if;
          if cp.require_photo_on_nok and cardinality(v_photos) = 0 then
            v_reason := 'photo_required'; raise exception using errcode = 'P0001';
          end if;
        end if;
        if cp.require_photo and v_status <> 'na' and cardinality(v_photos) = 0 then
          v_reason := 'photo_required'; raise exception using errcode = 'P0001';
        end if;
      end if;

      v_items := app.walk_point_items(w.id, cp.id);
      v_eval := app.evaluate_answers(v_items, r->'answers');
      if v_status in ('ok','nok','needs_repair','critical') then
        -- required answers; items created after the check started are tolerated (template changed offline)
        if exists (select 1 from jsonb_array_elements_text(v_eval->'missing_required') m
                   join public.checklist_items ci on ci.id = m::uuid
                   where ci.created_at <= coalesce(v_started, now())) then
          v_reason := 'required_answers_missing'; raise exception using errcode = 'P0001';
        end if;
        -- an OK result cannot contain failed measurements
        if v_status = 'ok' and (v_eval->>'failed')::int > 0 then
          v_reason := 'ok_with_failed_answers'; raise exception using errcode = 'P0001';
        end if;
      end if;

      -- conflict: another device already submitted this point – keep the earliest check, log the duplicate
      select * into v_existing from public.walk_point_results where walk_id = w.id and control_point_id = cp.id;
      if found then
        perform app.audit_event(w.org_id, 'sync_conflict', 'walk_point_results', v_existing.id,
                                jsonb_build_object('rejected_payload', r, 'device_id', p->>'device_id'));
        v_reason := 'point_already_recorded'; raise exception using errcode = 'P0001';
      end if;

      insert into public.walk_point_results(org_id, walk_id, control_point_id, client_uuid, qr_code_id, qr_token, scan_method,
             scanned_at, started_at, finished_at, status, na_reason, skip_reason, comment, answers, checklist_snapshot,
             photo_paths, score, geo, device_id, performed_by)
      values (w.org_id, w.id, cp.id, (r->>'client_uuid')::uuid, q.id, case when q.id is not null then q.token end,
              nullif(r->>'scan_method','')::public.scan_method,
              v_scanned, v_started, coalesce(v_finished, now()), v_status, r->>'na_reason', r->>'skip_reason', r->>'comment',
              coalesce(v_eval->'evaluated','[]'::jsonb), v_items, v_photos, (v_eval->>'score')::numeric,
              case when s.location_check_enabled then r->'geo' end, p->>'device_id', v_uid);
      accepted := accepted || to_jsonb(r->>'client_uuid');
    exception
      when sqlstate 'P0001' then
        rejected := rejected || jsonb_build_object('client_uuid', r->>'client_uuid', 'reason', coalesce(v_reason, sqlerrm));
      when invalid_text_representation or invalid_datetime_format or datetime_field_overflow then
        rejected := rejected || jsonb_build_object('client_uuid', r->>'client_uuid', 'reason', 'invalid_format');
    end;
  end loop;

  -- update walk progress
  update public.walks wk set
    status = case when wk.status = 'planned' and exists (select 1 from public.walk_point_results x where x.walk_id = wk.id)
                  then 'in_progress'::public.walk_status
                  when wk.status = 'missed' and exists (select 1 from public.walk_point_results x where x.walk_id = wk.id)
                  then 'in_progress'::public.walk_status
                  else wk.status end,
    started_at = (select min(coalesce(x.scanned_at, x.finished_at)) from public.walk_point_results x where x.walk_id = wk.id),
    performed_by = coalesce(wk.performed_by, v_uid),
    device_id = coalesce(p->>'device_id', wk.device_id),
    current_point_id = coalesce((select x.control_point_id from public.walk_point_results x where x.walk_id = wk.id
                                 order by x.finished_at desc limit 1), wk.current_point_id),
    last_scan_at = (select max(x.scanned_at) from public.walk_point_results x where x.walk_id = wk.id),
    last_synced_at = now(),
    points_done = (select count(*) from public.walk_point_results x where x.walk_id = wk.id and x.status <> 'skipped'),
    nok_count = (select count(*) from public.walk_point_results x where x.walk_id = wk.id and x.status in ('nok','needs_repair','critical')),
    critical_count = (select count(*) from public.walk_point_results x where x.walk_id = wk.id and x.status = 'critical'),
    score = (select round(avg(x.score),1) from public.walk_point_results x where x.walk_id = wk.id and x.score is not null)
  where wk.id = w.id;

  -- finish
  if coalesce((p->>'finish')::boolean, false) and w.status not in ('completed','incomplete') then
    select count(*) into v_missing from public.walk_template_points wtp
     where wtp.template_id = w.walk_template_id and wtp.required
       and not exists (select 1 from public.walk_point_results x where x.walk_id = w.id and x.control_point_id = wtp.control_point_id
                       and x.status <> 'skipped');
    v_final := case when v_missing = 0 then 'completed' else 'incomplete' end;
    v_flags := app.evaluate_walk_flags(w.id);
    update public.walks set status = v_final,
           completed_at = coalesce((p->>'completed_at')::timestamptz, now()),
           flags = v_flags
     where id = w.id;
    if jsonb_array_length(v_flags) > 0 then
      perform app.audit_event(w.org_id, 'walk_flags', 'walks', w.id, jsonb_build_object('flags', v_flags));
    end if;
  end if;

  -- device heartbeat (dashboard shows last sync)
  if p ? 'device_id' then
    insert into public.devices(org_id, user_id, device_id, platform, app_version, last_sync_at, last_seen_at, pending_items)
    values (w.org_id, v_uid, p->>'device_id', coalesce(p->>'platform','android'), p->>'app_version', now(), now(),
            coalesce((p->>'pending_items')::int, 0))
    on conflict (user_id, device_id) do update set last_sync_at = now(), last_seen_at = now(),
      app_version = excluded.app_version, pending_items = excluded.pending_items, org_id = excluded.org_id;
  end if;

  select * into w from public.walks where id = w.id;
  return jsonb_build_object('accepted', accepted, 'rejected', rejected, 'walk_status', w.status,
                            'points_done', w.points_done, 'points_total', w.points_total, 'flags', w.flags,
                            'server_time', now());
end $$;

-- Device heartbeat without a walk (app start / background sync)
create or replace function public.device_heartbeat(p_org uuid, p_device_id text, p_platform text, p_app_version text,
                                                   p_push_token text default null, p_pending integer default 0)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not app.is_member(p_org) then raise exception 'not allowed' using errcode = '42501'; end if;
  insert into public.devices(org_id, user_id, device_id, platform, app_version, push_token, last_sync_at, last_seen_at, pending_items)
  values (p_org, auth.uid(), p_device_id, p_platform, p_app_version, p_push_token, now(), now(), coalesce(p_pending,0))
  on conflict (user_id, device_id) do update set org_id = excluded.org_id, platform = excluded.platform,
    app_version = excluded.app_version, push_token = coalesce(excluded.push_token, public.devices.push_token),
    last_sync_at = now(), last_seen_at = now(), pending_items = excluded.pending_items;
end $$;

-- ===========================================================================
-- Offline bundle for the mobile app: my walks in a time window with everything needed to execute offline
-- ===========================================================================
create or replace function public.my_walk_bundle(p_org uuid, p_hours_ahead integer default 24)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_walks jsonb; v_cps jsonb; v_cp_ids uuid[];
begin
  if not app.has_perm(p_org, 'walks.execute') then raise exception 'not allowed' using errcode = '42501'; end if;

  with my as (
    select w.* from public.walks w
    where w.org_id = p_org
      and w.status in ('planned','in_progress','missed')
      and w.due_start < now() + make_interval(hours => least(greatest(p_hours_ahead,1),168))
      and w.due_end + make_interval(mins => w.grace_minutes) > now() - interval '12 hours'
      and (auth.uid() in (select app.walk_assignees(w.id)) or w.performed_by = auth.uid())
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', my.id, 'title', my.title, 'status', my.status, 'due_start', my.due_start, 'due_end', my.due_end,
           'note', my.note, 'random_items', my.random_items, 'enforce_order', wt.enforce_order,
           'walk_type', wty.name, 'walk_type_color', wty.color,
           'points', (select coalesce(jsonb_agg(jsonb_build_object('control_point_id', wtp.control_point_id,
                                       'position', wtp.position, 'required', wtp.required) order by wtp.position), '[]'::jsonb)
                      from public.walk_template_points wtp where wtp.template_id = my.walk_template_id),
           'done', (select coalesce(jsonb_agg(jsonb_build_object('control_point_id', x.control_point_id, 'status', x.status,
                                       'finished_at', x.finished_at)), '[]'::jsonb)
                    from public.walk_point_results x where x.walk_id = my.id)
         ) order by my.due_start), '[]'::jsonb),
         coalesce(array_agg(distinct my.walk_template_id), '{}')
    into v_walks, v_cp_ids
    from my join public.walk_templates wt on wt.id = my.walk_template_id
            join public.walk_types wty on wty.id = wt.walk_type_id;

  select coalesce(jsonb_agg(jsonb_build_object(
           'id', cp.id, 'code', cp.code, 'name', cp.name, 'description', cp.description,
           'location', l.name, 'department', d.name, 'inspection_scope', cp.inspection_scope,
           'reference_photo_path', cp.reference_photo_path, 'expected_duration_seconds', cp.expected_duration_seconds,
           'require_photo', cp.require_photo, 'require_photo_on_nok', cp.require_photo_on_nok,
           'require_comment_on_nok', cp.require_comment_on_nok, 'instruction_id', cp.instruction_id,
           'qr_tokens', (select coalesce(jsonb_agg(q.token), '[]'::jsonb) from public.qr_codes q
                         where q.entity_type = 'control_point' and q.entity_id = cp.id and q.status = 'active'),
           'checklist', (select coalesce(jsonb_agg(to_jsonb(ci) order by ci.position), '[]'::jsonb)
                         from public.checklist_items ci where ci.template_id = cp.checklist_template_id)
         )), '[]'::jsonb)
    into v_cps
    from public.control_points cp
    left join public.locations l on l.id = cp.location_id
    left join public.departments d on d.id = cp.department_id
   where cp.id in (select wtp.control_point_id from public.walk_template_points wtp where wtp.template_id = any(v_cp_ids));

  return jsonb_build_object('server_time', now(), 'org_id', p_org, 'walks', v_walks, 'control_points', v_cps);
end $$;

-- ===========================================================================
-- Instruction workflow. AI drafts can never be self-approved; safety-critical categories require four-eyes.
-- ===========================================================================
create or replace function public.create_instruction_revision(p_instruction_id uuid, p_change_note text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare i public.instructions; v_prev public.instruction_revisions; v_id uuid;
begin
  select * into i from public.instructions where id = p_instruction_id;
  if not found or not app.has_perm(i.org_id, 'instructions.edit') then raise exception 'not allowed' using errcode = '42501'; end if;
  if exists (select 1 from public.instruction_revisions where instruction_id = i.id and status in ('draft','in_review')) then
    raise exception 'an open draft already exists' using errcode = '22023';
  end if;
  select * into v_prev from public.instruction_revisions where instruction_id = i.id order by revision_no desc limit 1;
  insert into public.instruction_revisions(org_id, instruction_id, revision_no, content, change_note, created_by)
  values (i.org_id, i.id, coalesce(v_prev.revision_no, 0) + 1,
          coalesce(v_prev.content, '{"purpose":"","ppe":[],"hazards":[],"warnings":[],"steps":[],"videos":[]}'::jsonb),
          p_change_note, auth.uid())
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.submit_instruction_revision(p_revision_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.instruction_revisions; i public.instructions; u uuid;
begin
  select * into r from public.instruction_revisions where id = p_revision_id for update;
  if not found or not app.has_perm(r.org_id, 'instructions.edit') then raise exception 'not allowed' using errcode = '42501'; end if;
  if r.status not in ('draft','rejected') then raise exception 'only drafts can be submitted' using errcode = '22023'; end if;
  if jsonb_array_length(r.content->'steps') = 0 then raise exception 'instruction must contain at least one step' using errcode = '22023'; end if;
  update public.instruction_revisions set status = 'in_review', submitted_at = now(), submitted_by = auth.uid(), rejected_reason = null
   where id = r.id;
  select * into i from public.instructions where id = r.instruction_id;
  update public.instructions set status = case when published_revision_id is null then 'in_review'::public.instruction_status else status end
   where id = i.id;
  for u in select m.user_id from public.memberships m join public.role_permissions rp on rp.role = m.role
           where m.org_id = r.org_id and m.active and rp.permission = 'instructions.approve' and m.user_id <> auth.uid()
             and m.role not in ('super_admin') limit 20 loop
    perform app.notify(r.org_id, u, 'instruction_review', i.doc_number || ' ' || i.title, 'instruction', i.id);
  end loop;
end $$;

create or replace function public.approve_instruction_revision(p_revision_id uuid, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.instruction_revisions; i public.instructions;
begin
  if auth.uid() is null then raise exception 'a human approver is required' using errcode = '42501'; end if;
  select * into r from public.instruction_revisions where id = p_revision_id for update;
  if not found or not app.has_perm(r.org_id, 'instructions.approve') then raise exception 'not allowed' using errcode = '42501'; end if;
  if r.status <> 'in_review' then raise exception 'revision is not awaiting approval' using errcode = '22023'; end if;
  select * into i from public.instructions where id = r.instruction_id for update;
  -- four-eyes principle for safety-relevant documents and for every AI-assisted draft
  if (i.category in ('hse','emergency','machine_operation','tpm','smed') or r.ai_generated)
     and auth.uid() in (r.created_by, r.submitted_by) then
    raise exception 'safety-relevant or AI-assisted instructions must be approved by a different person' using errcode = '42501';
  end if;
  perform set_config('app.allow_revision_approval', 'on', true);
  update public.instruction_revisions set status = 'superseded' where instruction_id = i.id and status = 'approved';
  update public.instruction_revisions set status = 'approved', approved_at = now(), approved_by = auth.uid(),
         change_note = coalesce(p_note, change_note) where id = r.id;
  perform set_config('app.allow_revision_approval', 'off', true);
  update public.instructions set status = 'approved', published_revision_id = r.id where id = i.id;
  perform app.notify(i.org_id, i.responsible_user_id, 'instruction_published', i.doc_number || ' rev. ' || r.revision_no, 'instruction', i.id);
end $$;

create or replace function public.reject_instruction_revision(p_revision_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.instruction_revisions;
begin
  select * into r from public.instruction_revisions where id = p_revision_id for update;
  if not found or not app.has_perm(r.org_id, 'instructions.approve') then raise exception 'not allowed' using errcode = '42501'; end if;
  if r.status <> 'in_review' then raise exception 'revision is not awaiting approval' using errcode = '22023'; end if;
  if coalesce(trim(p_reason),'') = '' then raise exception 'reason required' using errcode = '22023'; end if;
  update public.instruction_revisions set status = 'rejected', rejected_reason = p_reason where id = r.id;
end $$;

-- ===========================================================================
-- Invitations: e-mail link, activation link or one-time code. Plain secrets are returned once.
-- ===========================================================================
create or replace function app.sha256_hex(p text) returns text
language sql immutable set search_path = '' as $$ select encode(extensions.digest(p, 'sha256'), 'hex'); $$;

create or replace function public.create_invitation(p_org uuid, p_email text, p_full_name text, p_role public.app_role,
                                                    p_department uuid default null, p_valid_days integer default 7)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_token text := app.random_token(24); v_code text; v_id uuid; alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; i int;
begin
  if not app.has_perm(p_org, 'users.manage') then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_role = 'super_admin' and app.current_role(p_org) <> 'super_admin' then
    raise exception 'only a super administrator can invite a super administrator' using errcode = '42501';
  end if;
  v_code := '';
  for i in 1..10 loop
    v_code := v_code || substr(alphabet, 1 + (get_byte(extensions.gen_random_bytes(1), 0) % 32), 1);
  end loop;
  insert into public.invitations(org_id, email, full_name, role, department_id, token_hash, code_hash, expires_at, created_by)
  values (p_org, nullif(lower(trim(p_email)),''), p_full_name, p_role, p_department, app.sha256_hex(v_token), app.sha256_hex(v_code),
          now() + make_interval(days => least(greatest(p_valid_days,1),30)), auth.uid())
  returning id into v_id;
  return jsonb_build_object('id', v_id, 'token', v_token, 'code', substr(v_code,1,5) || '-' || substr(v_code,6,5));
end $$;

create or replace function public.accept_invitation(p_secret text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare inv public.invitations; v_norm text; v_email text;
begin
  if auth.uid() is null then raise exception 'authentication required' using errcode = '42501'; end if;
  v_norm := upper(replace(replace(trim(p_secret), '-', ''), ' ', ''));
  select * into inv from public.invitations
   where (token_hash = app.sha256_hex(trim(p_secret)) or code_hash = app.sha256_hex(v_norm))
   for update;
  if not found or inv.accepted_at is not null or inv.revoked_at is not null or inv.expires_at < now() then
    raise exception 'invitation invalid or expired' using errcode = '22023';
  end if;
  select lower(email) into v_email from auth.users where id = auth.uid();
  if inv.email is not null and inv.email <> v_email then
    raise exception 'invitation was issued for a different e-mail address' using errcode = '42501';
  end if;
  insert into public.memberships(org_id, user_id, role, department_id)
  values (inv.org_id, auth.uid(), inv.role, inv.department_id)
  on conflict (org_id, user_id) do update set active = true, role = excluded.role, department_id = excluded.department_id,
     deactivated_at = null, deactivated_by = null;
  if coalesce(inv.full_name,'') <> '' then
    update public.profiles set full_name = inv.full_name where id = auth.uid() and full_name = '';
  end if;
  update public.invitations set accepted_at = now(), accepted_by = auth.uid() where id = inv.id;
  return inv.org_id;
end $$;

-- ===========================================================================
-- Dashboard (real time: computed on demand, UI subscribes to realtime changes on walks)
-- ===========================================================================
create or replace function public.dashboard_summary(p_org uuid, p_from timestamptz, p_to timestamptz)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare res jsonb;
begin
  if not (app.has_perm(p_org,'reports.view') or app.has_perm(p_org,'walks.view_all')) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  with w as (
    select wk.*, (wk.status in ('planned','in_progress') and wk.due_end < now()) as is_overdue,
           (wk.status in ('completed','incomplete') and wk.completed_at <= wk.due_end + make_interval(mins => wk.grace_minutes)) as on_time
    from public.walks wk where wk.org_id = p_org and wk.due_start >= p_from and wk.due_start < p_to and wk.status <> 'cancelled'
  )
  select jsonb_build_object(
    'planned', (select count(*) from w),
    'completed', (select count(*) from w where status = 'completed'),
    'incomplete', (select count(*) from w where status = 'incomplete'),
    'in_progress', (select count(*) from w where status = 'in_progress'),
    'not_started', (select count(*) from w where status = 'planned' and not is_overdue),
    'overdue', (select count(*) from w where is_overdue),
    'missed', (select count(*) from w where status = 'missed'),
    'completion_pct', (select case when count(*) filter (where due_end < now() or status in ('completed','incomplete')) = 0 then null
                         else round(100.0 * count(*) filter (where status = 'completed')
                                    / count(*) filter (where due_end < now() or status in ('completed','incomplete')), 1) end from w),
    'on_time_pct', (select case when count(*) filter (where status in ('completed','incomplete')) = 0 then null
                      else round(100.0 * count(*) filter (where on_time) / count(*) filter (where status in ('completed','incomplete')), 1) end from w),
    'avg_duration_min', (select round(avg(extract(epoch from completed_at - started_at)/60)::numeric, 1) from w
                         where completed_at is not null and started_at is not null),
    'nonconformities', (select coalesce(sum(nok_count),0) from w),
    'critical', (select coalesce(sum(critical_count),0) from w),
    'flagged_walks', (select count(*) from w where jsonb_array_length(flags) > 0),
    'open_issues', (select count(*) from public.issues where org_id = p_org and status in ('open','in_progress')),
    'open_critical_issues', (select count(*) from public.issues where org_id = p_org and status in ('open','in_progress') and priority = 'critical'),
    'overdue_issues', (select count(*) from public.issues where org_id = p_org and status in ('open','in_progress') and due_at < now()),
    'active_walks', (select coalesce(jsonb_agg(jsonb_build_object(
          'id', w.id, 'title', w.title, 'performer', p.full_name, 'points_done', w.points_done, 'points_total', w.points_total,
          'current_point', cp.code || ' ' || cp.name, 'last_scan_at', w.last_scan_at, 'last_synced_at', w.last_synced_at,
          'due_end', w.due_end) order by w.last_scan_at desc nulls last), '[]'::jsonb)
        from w left join public.profiles p on p.id = w.performed_by left join public.control_points cp on cp.id = w.current_point_id
        where w.status = 'in_progress'),
    'last_scan', (select jsonb_build_object('at', x.scanned_at, 'point', cp.code || ' ' || cp.name, 'by', p.full_name, 'status', x.status)
        from public.walk_point_results x join public.control_points cp on cp.id = x.control_point_id
        left join public.profiles p on p.id = x.performed_by
        where x.org_id = p_org order by x.scanned_at desc nulls last limit 1),
    'by_user', (select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb) from (
        select p.full_name as name, count(*) as walks, count(*) filter (where w.status = 'completed') as completed,
               coalesce(sum(w.nok_count),0) as nok, round(avg(w.score),1) as avg_score
        from w join public.profiles p on p.id = w.performed_by group by p.full_name order by 2 desc limit 20) t),
    'by_department', (select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb) from (
        select coalesce(d.name, '—') as name, count(*) as walks, count(*) filter (where w.status = 'completed') as completed,
               coalesce(sum(w.nok_count),0) as nok
        from w left join public.departments d on d.id = w.assigned_department_id group by d.name order by 2 desc) t),
    'by_shift', (select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb) from (
        select coalesce(s.name, '—') as name, count(*) as walks, count(*) filter (where w.status = 'completed') as completed,
               coalesce(sum(w.nok_count),0) as nok
        from w left join public.walk_schedules sc on sc.id = w.schedule_id left join public.shifts s on s.id = coalesce(w.assigned_shift_id, sc.shift_id)
        group by s.name order by 2 desc) t),
    'trend_daily', (select coalesce(jsonb_agg(row_to_json(t) order by t.day), '[]'::jsonb) from (
        select (due_start at time zone 'Europe/Warsaw')::date as day, count(*) as planned,
               count(*) filter (where status = 'completed') as completed,
               count(*) filter (where status = 'missed') as missed, coalesce(sum(nok_count),0) as nok
        from w group by 1) t),
    'devices', (select coalesce(jsonb_agg(jsonb_build_object('user', p.full_name, 'device_id', dv.device_id, 'platform', dv.platform,
                 'last_sync_at', dv.last_sync_at, 'pending_items', dv.pending_items) order by dv.last_sync_at), '[]'::jsonb)
        from public.devices dv join public.profiles p on p.id = dv.user_id where dv.org_id = p_org and dv.platform <> 'web')
  ) into res;
  return res;
end $$;

-- Grants: RPCs callable by authenticated users only (each checks permissions itself)
do $$
declare f text;
begin
  foreach f in array array[
    'public.generate_walks_now(uuid, integer)',
    'public.create_adhoc_walk(uuid, uuid, timestamptz, timestamptz, text)',
    'public.sync_walk(jsonb)',
    'public.device_heartbeat(uuid, text, text, text, text, integer)',
    'public.my_walk_bundle(uuid, integer)',
    'public.create_instruction_revision(uuid, text)',
    'public.submit_instruction_revision(uuid)',
    'public.approve_instruction_revision(uuid, text)',
    'public.reject_instruction_revision(uuid, text)',
    'public.create_invitation(uuid, text, text, public.app_role, uuid, integer)',
    'public.accept_invitation(text)',
    'public.dashboard_summary(uuid, timestamptz, timestamptz)']
  loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

-- internal functions are not callable by API users
revoke execute on all functions in schema app from public, anon;
grant execute on function app.is_member(uuid), app.user_org_ids(), app.current_role(uuid), app.has_perm(uuid, text),
  app.walk_assignees(uuid), app.can_execute_walk(uuid) to authenticated;
grant execute on function app.random_token(integer) to authenticated, service_role;
