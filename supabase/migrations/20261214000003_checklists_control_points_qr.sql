-- Migration 003: checklist templates (universal form builder), control points, QR codes with persistent IDs.

create type public.checklist_item_type as enum (
  'yes_no','ok_nok','single_choice','multi_choice','text','number',
  'temperature','pressure','dimension','rating','photo','signature','qr_scan'
);

create table public.checklist_templates (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (length(trim(name)) >= 2),
  description text,
  -- free tags such as ISO 9001, ISO 45001, 5S, TPM – supports processes, never claims compliance
  standards text[] not null default '{}',
  version integer not null default 1,
  -- how many questions from the random pool are added to each walk (anti-fraud)
  random_pool_draw integer not null default 0 check (random_pool_draw >= 0),
  is_demo boolean not null default false,
  active boolean not null default true,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.checklist_items (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  template_id uuid not null references public.checklist_templates(id) on delete cascade,
  position integer not null default 0,
  question text not null check (length(trim(question)) >= 2),
  help_text text,
  item_type public.checklist_item_type not null,
  required boolean not null default true,
  options jsonb not null default '[]'::jsonb check (jsonb_typeof(options) = 'array'),
  unit text,
  min_value numeric,
  max_value numeric,
  weight numeric not null default 1 check (weight >= 0),
  -- conditional question: {"item_id": "...", "equals": <value>}
  condition jsonb check (condition is null or (jsonb_typeof(condition) = 'object' and condition ? 'item_id')),
  -- random pool questions are only asked when drawn for a walk
  in_random_pool boolean not null default false,
  -- photo required when answer fails (NOK / out of range)
  photo_on_fail boolean not null default false,
  created_at timestamptz not null default now(),
  check (min_value is null or max_value is null or min_value <= max_value),
  check (item_type not in ('single_choice','multi_choice') or jsonb_array_length(options) >= 2)
);
create index checklist_items_tpl_idx on public.checklist_items(template_id, position);

-- bump template version whenever items change (executions snapshot items, history stays intact)
create or replace function app.bump_template_version() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_tpl uuid := coalesce(new.template_id, old.template_id);
begin
  update public.checklist_templates set version = version + 1, updated_at = now() where id = v_tpl;
  return null;
end $$;
create trigger trg_bump_version after insert or update or delete on public.checklist_items
  for each row execute function app.bump_template_version();

-- ---------------------------------------------------------------------------
-- Control points
-- ---------------------------------------------------------------------------
create table public.control_points (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  code text not null,                         -- human readable number, e.g. PK-0001
  name text not null check (length(trim(name)) >= 2),
  description text,
  location_id uuid references public.locations(id) on delete set null,
  department_id uuid references public.departments(id) on delete set null,
  asset_id uuid references public.assets(id) on delete set null,
  instruction_id uuid references public.instructions(id) on delete set null,
  checklist_template_id uuid references public.checklist_templates(id) on delete set null,
  inspection_scope text[] not null default '{}',     -- elements subject to inspection
  place_photo_path text,
  reference_photo_path text,                          -- correct state ("wzorzec")
  responsible_user_id uuid references public.profiles(id) on delete set null,
  frequency_note text,                                -- human readable; real scheduling is in walk_schedules
  expected_duration_seconds integer not null default 120 check (expected_duration_seconds between 5 and 86400),
  require_photo boolean not null default false,       -- always require fresh photo
  require_photo_on_nok boolean not null default true,
  require_comment_on_nok boolean not null default true,
  map_id uuid,
  map_x numeric check (map_x is null or map_x between 0 and 1),
  map_y numeric check (map_y is null or map_y between 0 and 1),
  is_demo boolean not null default false,
  active boolean not null default true,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, code)
);

create trigger trg_touch before update on public.checklist_templates for each row execute function app.touch_updated_at();
create trigger trg_touch before update on public.control_points for each row execute function app.touch_updated_at();

-- ---------------------------------------------------------------------------
-- QR codes. Payload = <APP_URL>/q/<token>. The token is random, carries no data,
-- and resolving it requires an authenticated member of the same organization.
-- The token points to a persistent entity id, so editing checklists/instructions never requires reprinting.
-- ---------------------------------------------------------------------------
create type public.qr_entity_type as enum ('control_point','asset','location','instruction');
create type public.qr_status as enum ('active','revoked');

create or replace function app.random_token(p_bytes integer default 16) returns text
language sql volatile set search_path = '' as $$
  select translate(rtrim(encode(extensions.gen_random_bytes(p_bytes), 'base64'), '='), '+/', '-_');
$$;

create table public.qr_codes (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  token text not null unique default app.random_token(16) check (token ~ '^[A-Za-z0-9_-]{16,64}$'),
  entity_type public.qr_entity_type not null,
  entity_id uuid not null,
  status public.qr_status not null default 'active',
  label text,
  revoked_at timestamptz,
  revoked_by uuid references public.profiles(id),
  revoke_reason text,
  replaced_by uuid references public.qr_codes(id),
  print_count integer not null default 0,
  last_printed_at timestamptz,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);
-- at most one active code per entity
create unique index qr_one_active_per_entity on public.qr_codes(entity_type, entity_id) where status = 'active';
create index qr_entity_idx on public.qr_codes(entity_type, entity_id);

create or replace function app.qr_validate_entity() returns trigger
language plpgsql security definer set search_path = '' as $$
declare ok boolean;
begin
  ok := case new.entity_type
    when 'control_point' then exists(select 1 from public.control_points where id = new.entity_id and org_id = new.org_id)
    when 'asset' then exists(select 1 from public.assets where id = new.entity_id and org_id = new.org_id)
    when 'location' then exists(select 1 from public.locations where id = new.entity_id and org_id = new.org_id)
    when 'instruction' then exists(select 1 from public.instructions where id = new.entity_id and org_id = new.org_id)
  end;
  if not ok then
    raise exception 'QR entity % % not found in organization', new.entity_type, new.entity_id using errcode = '23503';
  end if;
  if tg_op = 'UPDATE' and (new.token <> old.token or new.entity_id <> old.entity_id or new.entity_type <> old.entity_type) then
    raise exception 'QR token and target are immutable; revoke and issue a new code instead' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger trg_qr_validate before insert or update on public.qr_codes
  for each row execute function app.qr_validate_entity();

-- Auto-issue a QR code for each new control point / asset / location / instruction
create or replace function app.auto_issue_qr() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.qr_codes(org_id, entity_type, entity_id, created_by)
  values (new.org_id, tg_argv[0]::public.qr_entity_type, new.id, auth.uid())
  on conflict do nothing;
  return null;
end $$;
create trigger trg_auto_qr after insert on public.control_points for each row execute function app.auto_issue_qr('control_point');
create trigger trg_auto_qr after insert on public.assets for each row execute function app.auto_issue_qr('asset');
create trigger trg_auto_qr after insert on public.locations for each row execute function app.auto_issue_qr('location');
create trigger trg_auto_qr after insert on public.instructions for each row execute function app.auto_issue_qr('instruction');

-- Revoke + replace (e.g. damaged or copied label). Returns the new code.
create or replace function public.replace_qr_code(p_qr_id uuid, p_reason text default null)
returns public.qr_codes
language plpgsql security definer set search_path = '' as $$
declare old_qr public.qr_codes; new_qr public.qr_codes;
begin
  select * into old_qr from public.qr_codes where id = p_qr_id for update;
  if not found or not app.has_perm(old_qr.org_id, 'qr.manage') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if old_qr.status <> 'active' then
    raise exception 'QR code is already revoked' using errcode = '22023';
  end if;
  update public.qr_codes set status = 'revoked', revoked_at = now(), revoked_by = auth.uid(), revoke_reason = p_reason
   where id = old_qr.id;
  insert into public.qr_codes(org_id, entity_type, entity_id, label, created_by)
  values (old_qr.org_id, old_qr.entity_type, old_qr.entity_id, old_qr.label, auth.uid())
  returning * into new_qr;
  update public.qr_codes set replaced_by = new_qr.id where id = old_qr.id;
  return new_qr;
end $$;

-- Ensure an active code exists for an entity (e.g. after manual revoke without replacement)
create or replace function public.ensure_qr_code(p_entity_type public.qr_entity_type, p_entity_id uuid)
returns public.qr_codes
language plpgsql security definer set search_path = '' as $$
declare v_org uuid; q public.qr_codes;
begin
  v_org := case p_entity_type
    when 'control_point' then (select org_id from public.control_points where id = p_entity_id)
    when 'asset' then (select org_id from public.assets where id = p_entity_id)
    when 'location' then (select org_id from public.locations where id = p_entity_id)
    when 'instruction' then (select org_id from public.instructions where id = p_entity_id)
  end;
  if v_org is null or not app.has_perm(v_org, 'qr.manage') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into q from public.qr_codes where entity_type = p_entity_type and entity_id = p_entity_id and status = 'active';
  if found then return q; end if;
  insert into public.qr_codes(org_id, entity_type, entity_id, created_by) values (v_org, p_entity_type, p_entity_id, auth.uid())
  returning * into q;
  return q;
end $$;

-- Register printing (reprint counter)
create or replace function public.mark_qr_printed(p_ids uuid[])
returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  update public.qr_codes q set print_count = print_count + 1, last_printed_at = now()
   where q.id = any(p_ids) and app.has_perm(q.org_id, 'qr.manage');
  get diagnostics n = row_count;
  return n;
end $$;

-- Resolve a scanned token. Returns nothing for non-members (no information leak).
create or replace function public.resolve_qr(p_token text)
returns table (qr_id uuid, org_id uuid, entity_type public.qr_entity_type, entity_id uuid, status public.qr_status,
               replaced_by_token text, title text)
language sql stable security definer set search_path = '' as $$
  select q.id, q.org_id, q.entity_type, q.entity_id, q.status,
         (select r.token from public.qr_codes r where r.id = q.replaced_by and app.is_member(r.org_id)),
         case q.entity_type
           when 'control_point' then (select cp.code || ' – ' || cp.name from public.control_points cp where cp.id = q.entity_id)
           when 'asset' then (select a.inventory_no || ' – ' || a.name from public.assets a where a.id = q.entity_id)
           when 'location' then (select l.code || ' – ' || l.name from public.locations l where l.id = q.entity_id)
           when 'instruction' then (select i.doc_number || ' – ' || i.title from public.instructions i where i.id = q.entity_id)
         end
  from public.qr_codes q
  where q.token = p_token and app.is_member(q.org_id);
$$;

revoke execute on function public.replace_qr_code(uuid, text), public.ensure_qr_code(public.qr_entity_type, uuid),
  public.mark_qr_printed(uuid[]), public.resolve_qr(text) from public, anon;
grant execute on function public.replace_qr_code(uuid, text), public.ensure_qr_code(public.qr_entity_type, uuid),
  public.mark_qr_printed(uuid[]), public.resolve_qr(text) to authenticated;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.checklist_templates enable row level security;
alter table public.checklist_items enable row level security;
alter table public.control_points enable row level security;
alter table public.qr_codes enable row level security;

create policy sel on public.checklist_templates for select to authenticated using (app.is_member(org_id));
create policy wr on public.checklist_templates for all to authenticated
  using (app.has_perm(org_id,'checklists.manage')) with check (app.has_perm(org_id,'checklists.manage'));
create policy sel on public.checklist_items for select to authenticated using (app.is_member(org_id));
create policy wr on public.checklist_items for all to authenticated
  using (app.has_perm(org_id,'checklists.manage')) with check (app.has_perm(org_id,'checklists.manage'));

create policy sel on public.control_points for select to authenticated using (app.is_member(org_id));
create policy wr on public.control_points for all to authenticated
  using (app.has_perm(org_id,'control_points.manage')) with check (app.has_perm(org_id,'control_points.manage'));

create policy sel on public.qr_codes for select to authenticated using (app.is_member(org_id));
create policy ins on public.qr_codes for insert to authenticated with check (app.has_perm(org_id,'qr.manage'));
create policy upd on public.qr_codes for update to authenticated
  using (app.has_perm(org_id,'qr.manage')) with check (app.has_perm(org_id,'qr.manage'));
