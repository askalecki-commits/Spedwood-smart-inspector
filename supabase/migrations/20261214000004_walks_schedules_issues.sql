-- Migration 004: walk types and templates (routes), schedules, walk instances, point results,
-- issues (non-conformities / corrective actions), notifications, devices.

alter table public.teams add column shift_id uuid references public.shifts(id) on delete set null;

-- ---------------------------------------------------------------------------
-- Walk types: administrators can add their own
-- ---------------------------------------------------------------------------
create table public.walk_types (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  code text not null check (code ~ '^[a-z0-9_]{2,40}$'),
  name text not null,
  description text,
  color text not null default '#1F6FB2' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  is_demo boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (org_id, code)
);

create table public.walk_templates (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  walk_type_id uuid not null references public.walk_types(id) on delete restrict,
  name text not null check (length(trim(name)) >= 2),
  description text,
  enforce_order boolean not null default false,
  -- minimum plausible duration in seconds; null = computed from points' expected durations
  min_duration_seconds integer check (min_duration_seconds is null or min_duration_seconds >= 0),
  is_demo boolean not null default false,
  active boolean not null default true,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.walk_template_points (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  template_id uuid not null references public.walk_templates(id) on delete cascade,
  control_point_id uuid not null references public.control_points(id) on delete restrict,
  position integer not null default 0,
  required boolean not null default true,
  unique (template_id, control_point_id)
);
create index wtp_tpl_idx on public.walk_template_points(template_id, position);

-- ---------------------------------------------------------------------------
-- Schedules
-- ---------------------------------------------------------------------------
create type public.recurrence_kind as enum (
  'hourly','daily','per_shift','weekly','monthly','weekdays','before_production','after_production','ad_hoc'
);

create table public.walk_schedules (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  walk_template_id uuid not null references public.walk_templates(id) on delete cascade,
  name text not null,
  recurrence public.recurrence_kind not null,
  interval_hours integer check (interval_hours is null or interval_hours between 1 and 24),
  time_of_day time,
  window_start time,        -- hourly: first slot of the day
  window_end time,          -- hourly: last slot of the day
  days_of_week smallint[] not null default '{1,2,3,4,5,6,7}' check (days_of_week <@ '{1,2,3,4,5,6,7}'::smallint[]),
  day_of_month smallint check (day_of_month is null or day_of_month between 1 and 31),
  shift_id uuid references public.shifts(id) on delete set null,
  offset_minutes integer not null default 0 check (offset_minutes between -720 and 720),
  due_window_minutes integer not null default 120 check (due_window_minutes between 5 and 10080),
  grace_minutes integer not null default 60 check (grace_minutes between 0 and 10080),
  -- assignment target (at least one)
  assignee_user_id uuid references public.profiles(id) on delete set null,
  assignee_team_id uuid references public.teams(id) on delete set null,
  assignee_role public.app_role,
  assignee_department_id uuid references public.departments(id) on delete set null,
  assignee_shift_id uuid references public.shifts(id) on delete set null,
  escalate_to_user_id uuid references public.profiles(id) on delete set null,
  valid_from date not null default current_date,
  valid_to date,
  timezone text not null default 'Europe/Warsaw',
  is_demo boolean not null default false,
  active boolean not null default true,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (recurrence <> 'hourly' or (interval_hours is not null and window_start is not null and window_end is not null)),
  check (recurrence not in ('daily','weekly','weekdays','monthly') or time_of_day is not null),
  check (recurrence <> 'monthly' or day_of_month is not null),
  check (assignee_user_id is not null or assignee_team_id is not null or assignee_role is not null
         or assignee_department_id is not null or assignee_shift_id is not null)
);

-- ---------------------------------------------------------------------------
-- Walk instances
-- ---------------------------------------------------------------------------
create type public.walk_status as enum ('planned','in_progress','completed','incomplete','missed','cancelled');

create table public.walks (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  walk_template_id uuid not null references public.walk_templates(id) on delete restrict,
  schedule_id uuid references public.walk_schedules(id) on delete set null,
  title text not null,
  status public.walk_status not null default 'planned',
  is_adhoc boolean not null default false,
  note text,
  assigned_user_id uuid references public.profiles(id) on delete set null,
  assigned_team_id uuid references public.teams(id) on delete set null,
  assigned_role public.app_role,
  assigned_department_id uuid references public.departments(id) on delete set null,
  assigned_shift_id uuid references public.shifts(id) on delete set null,
  escalate_to_user_id uuid references public.profiles(id) on delete set null,
  due_start timestamptz not null,
  due_end timestamptz not null,
  grace_minutes integer not null default 60,
  started_at timestamptz,          -- device time of first scan
  completed_at timestamptz,        -- device time of completion
  performed_by uuid references public.profiles(id),
  device_id text,
  current_point_id uuid references public.control_points(id) on delete set null,
  last_scan_at timestamptz,
  last_synced_at timestamptz,      -- server time of last successful sync
  random_items jsonb not null default '{}'::jsonb,   -- {control_point_id: [checklist_item_id,...]}
  flags jsonb not null default '[]'::jsonb,          -- anti-fraud / anomaly findings
  score numeric,
  points_total integer not null default 0,
  points_done integer not null default 0,
  nok_count integer not null default 0,
  critical_count integer not null default 0,
  notified_upcoming_at timestamptz,
  notified_overdue_at timestamptz,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (due_end > due_start),
  unique (schedule_id, due_start)
);
create index walks_org_due_idx on public.walks(org_id, due_start);
create index walks_assignee_idx on public.walks(assigned_user_id, due_start);
create index walks_status_idx on public.walks(org_id, status);

create type public.point_result_status as enum ('ok','nok','na','needs_repair','critical','skipped');
create type public.scan_method as enum ('camera','nfc');

create table public.walk_point_results (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  walk_id uuid not null references public.walks(id) on delete cascade,
  control_point_id uuid not null references public.control_points(id) on delete restrict,
  client_uuid uuid not null unique,          -- idempotency key generated on the device
  qr_code_id uuid references public.qr_codes(id),
  qr_token text,
  scan_method public.scan_method,
  scanned_at timestamptz,                    -- device time
  started_at timestamptz,                    -- device time
  finished_at timestamptz,                   -- device time (time of the check)
  received_at timestamptz not null default now(),  -- server time (time of upload)
  status public.point_result_status not null,
  na_reason text,
  skip_reason text,
  comment text,
  answers jsonb not null default '[]'::jsonb check (jsonb_typeof(answers) = 'array'),
  checklist_snapshot jsonb not null default '[]'::jsonb,
  photo_paths text[] not null default '{}',
  score numeric,
  geo jsonb,                                  -- only when org enabled point-in-time location check
  device_id text,
  performed_by uuid not null references public.profiles(id),
  unique (walk_id, control_point_id)
);
create index wpr_cp_idx on public.walk_point_results(control_point_id, finished_at desc);

-- ---------------------------------------------------------------------------
-- Issues: non-conformities and corrective actions
-- ---------------------------------------------------------------------------
create type public.issue_priority as enum ('low','medium','high','critical');
create type public.issue_status as enum ('open','in_progress','resolved','verified','closed','rejected');

create table public.org_counters (
  org_id uuid not null references public.organizations(id) on delete cascade,
  counter text not null,
  year integer not null,
  value integer not null default 0,
  primary key (org_id, counter, year)
);

create table public.issues (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  number text not null,
  title text not null,
  description text,
  priority public.issue_priority not null default 'medium',
  status public.issue_status not null default 'open',
  source text not null default 'manual' check (source in ('manual','walk','audit','import')),
  location_id uuid references public.locations(id) on delete set null,
  control_point_id uuid references public.control_points(id) on delete set null,
  asset_id uuid references public.assets(id) on delete set null,
  walk_id uuid references public.walks(id) on delete set null,
  result_id uuid references public.walk_point_results(id) on delete set null,
  reporter_id uuid references public.profiles(id),
  assignee_id uuid references public.profiles(id),
  due_at timestamptz,
  cost numeric(12,2) check (cost is null or cost >= 0),
  currency text not null default 'PLN',
  photos_before text[] not null default '{}',
  photos_after text[] not null default '{}',
  root_cause text,
  five_why jsonb,
  corrective_action text,
  preventive_action text,
  resolved_at timestamptz,
  resolved_by uuid references public.profiles(id),
  verified_at timestamptz,
  verified_by uuid references public.profiles(id),
  verification_note text,
  is_repeat boolean not null default false,
  escalation_level integer not null default 0,
  escalated_at timestamptz,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, number)
);
create index issues_org_status_idx on public.issues(org_id, status);
create index issues_cp_idx on public.issues(control_point_id, created_at desc);

create or replace function app.next_counter(p_org uuid, p_counter text) returns integer
language plpgsql security definer set search_path = '' as $$
declare v integer; y integer := extract(year from now())::int;
begin
  insert into public.org_counters(org_id, counter, year, value) values (p_org, p_counter, y, 1)
  on conflict (org_id, counter, year) do update set value = public.org_counters.value + 1
  returning value into v;
  return v;
end $$;

create or replace function app.issue_before_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.number is null or new.number = '' then
    new.number := 'NC-' || extract(year from now())::int || '-' || lpad(app.next_counter(new.org_id, 'issue')::text, 5, '0');
  end if;
  if new.reporter_id is null then new.reporter_id := auth.uid(); end if;
  if new.due_at is null then
    new.due_at := now() + case new.priority when 'critical' then interval '1 day' when 'high' then interval '3 days'
                                             when 'medium' then interval '7 days' else interval '14 days' end;
  end if;
  if new.control_point_id is not null then
    new.is_repeat := exists (select 1 from public.issues i where i.control_point_id = new.control_point_id
                             and i.created_at > now() - interval '90 days');
  end if;
  return new;
end $$;
create trigger trg_issue_bi before insert on public.issues for each row execute function app.issue_before_insert();

-- Workflow guard: verification only by issues.manage and not by the person who resolved it
create or replace function app.issue_before_update() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'resolved' and old.status <> 'resolved' then
    new.resolved_at := now(); new.resolved_by := auth.uid();
  end if;
  if new.status = 'verified' and old.status <> 'verified' then
    if auth.uid() is not null and not app.has_perm(new.org_id, 'issues.manage') then
      raise exception 'only supervisors can verify the effectiveness of a repair' using errcode = '42501';
    end if;
    if old.status <> 'resolved' then
      raise exception 'issue must be resolved before verification' using errcode = '22023';
    end if;
    new.verified_at := now(); new.verified_by := auth.uid();
  end if;
  return new;
end $$;
create trigger trg_issue_bu before update on public.issues for each row execute function app.issue_before_update();

-- ---------------------------------------------------------------------------
-- Notifications and devices
-- ---------------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null check (type in ('walk_upcoming','walk_overdue','walk_missed','walk_assigned','nonconformity',
                                     'critical_hazard','issue_assigned','issue_overdue','issue_escalated',
                                     'instruction_review','instruction_published','report_ready')),
  title text not null,
  body text,
  entity_type text,
  entity_id uuid,
  data jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  push_status text not null default 'pending' check (push_status in ('pending','sent','failed','skipped')),
  push_attempts integer not null default 0,
  push_error text,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications(user_id, created_at desc);
create index notifications_push_idx on public.notifications(push_status, created_at) where push_status = 'pending';

create table public.devices (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  device_id text not null,
  platform text not null check (platform in ('ios','android','web')),
  app_version text,
  push_token text,
  last_sync_at timestamptz,
  last_seen_at timestamptz not null default now(),
  pending_items integer not null default 0,
  created_at timestamptz not null default now(),
  unique (user_id, device_id)
);

create trigger trg_touch before update on public.walk_templates for each row execute function app.touch_updated_at();
create trigger trg_touch before update on public.walk_schedules for each row execute function app.touch_updated_at();
create trigger trg_touch before update on public.walks for each row execute function app.touch_updated_at();
create trigger trg_touch before update on public.issues for each row execute function app.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Assignment helpers
-- ---------------------------------------------------------------------------
create or replace function app.walk_assignees(p_walk_id uuid) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select distinct m.user_id
  from public.walks w
  join public.memberships m on m.org_id = w.org_id and m.active
  join public.role_permissions rp on rp.role = m.role and rp.permission = 'walks.execute'
  where w.id = p_walk_id and (
       m.user_id = w.assigned_user_id
    or (w.assigned_team_id is not null and exists (select 1 from public.team_members tm where tm.team_id = w.assigned_team_id and tm.user_id = m.user_id))
    or (w.assigned_shift_id is not null and exists (select 1 from public.team_members tm join public.teams t on t.id = tm.team_id
                                                     where t.shift_id = w.assigned_shift_id and tm.user_id = m.user_id))
    or (w.assigned_user_id is null and w.assigned_team_id is null and w.assigned_shift_id is null
        and (w.assigned_role is null or m.role = w.assigned_role)
        and (w.assigned_department_id is null or m.department_id = w.assigned_department_id)
        and (w.assigned_role is not null or w.assigned_department_id is not null))
  );
$$;

create or replace function app.can_execute_walk(p_walk_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.walks w where w.id = p_walk_id
                 and (app.has_perm(w.org_id, 'walks.manage')
                      or (app.has_perm(w.org_id, 'walks.execute') and auth.uid() in (select app.walk_assignees(w.id)))));
$$;
grant execute on function app.walk_assignees(uuid), app.can_execute_walk(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.walk_types enable row level security;
alter table public.walk_templates enable row level security;
alter table public.walk_template_points enable row level security;
alter table public.walk_schedules enable row level security;
alter table public.walks enable row level security;
alter table public.walk_point_results enable row level security;
alter table public.org_counters enable row level security;
alter table public.issues enable row level security;
alter table public.notifications enable row level security;
alter table public.devices enable row level security;

create policy sel on public.walk_types for select to authenticated using (app.is_member(org_id));
create policy wr on public.walk_types for all to authenticated
  using (app.has_perm(org_id,'walks.manage')) with check (app.has_perm(org_id,'walks.manage'));
create policy sel on public.walk_templates for select to authenticated using (app.is_member(org_id));
create policy wr on public.walk_templates for all to authenticated
  using (app.has_perm(org_id,'walks.manage')) with check (app.has_perm(org_id,'walks.manage'));
create policy sel on public.walk_template_points for select to authenticated using (app.is_member(org_id));
create policy wr on public.walk_template_points for all to authenticated
  using (app.has_perm(org_id,'walks.manage')) with check (app.has_perm(org_id,'walks.manage'));
create policy sel on public.walk_schedules for select to authenticated using (app.is_member(org_id));
create policy wr on public.walk_schedules for all to authenticated
  using (app.has_perm(org_id,'walks.manage')) with check (app.has_perm(org_id,'walks.manage'));

-- Walks: managers/viewers see all; workers see the ones assigned to them or performed by them
create policy sel on public.walks for select to authenticated
  using (app.has_perm(org_id,'walks.view_all') or app.has_perm(org_id,'walks.manage')
         or performed_by = auth.uid()
         or (app.has_perm(org_id,'walks.execute') and auth.uid() in (select app.walk_assignees(id))));
create policy ins on public.walks for insert to authenticated with check (app.has_perm(org_id,'walks.manage'));
create policy upd on public.walks for update to authenticated
  using (app.has_perm(org_id,'walks.manage')) with check (app.has_perm(org_id,'walks.manage'));
-- results are written only through sync_walk() (server-side validation)
create policy sel on public.walk_point_results for select to authenticated
  using (app.has_perm(org_id,'walks.view_all') or app.has_perm(org_id,'walks.manage') or performed_by = auth.uid());

create policy sel on public.issues for select to authenticated
  using (app.has_perm(org_id,'issues.view_all') or reporter_id = auth.uid() or assignee_id = auth.uid());
create policy ins on public.issues for insert to authenticated
  with check (app.is_member(org_id) and app.current_role(org_id) <> 'read_only');
create policy upd_manage on public.issues for update to authenticated
  using (app.has_perm(org_id,'issues.manage')) with check (app.has_perm(org_id,'issues.manage'));
create policy upd_assignee on public.issues for update to authenticated
  using (assignee_id = auth.uid() and app.is_member(org_id))
  with check (assignee_id = auth.uid() and status in ('open','in_progress','resolved'));

create policy sel on public.notifications for select to authenticated using (user_id = auth.uid());
create policy upd on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy sel on public.devices for select to authenticated
  using (user_id = auth.uid() or app.has_perm(org_id,'walks.view_all'));
create policy ins on public.devices for insert to authenticated with check (user_id = auth.uid() and app.is_member(org_id));
create policy upd on public.devices for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy del on public.devices for delete to authenticated using (user_id = auth.uid());
