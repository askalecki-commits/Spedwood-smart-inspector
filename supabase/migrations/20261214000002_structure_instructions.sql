-- Migration 002: plant structure (locations, assets, teams, shifts), instructions with revisions,
-- acknowledgements, invitations.

-- ---------------------------------------------------------------------------
-- Locations (hall / zone / area). Hierarchical.
-- ---------------------------------------------------------------------------
create type public.location_kind as enum ('site','building','hall','zone','area','warehouse','outdoor','office','other');

create table public.locations (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  parent_id uuid references public.locations(id) on delete set null,
  department_id uuid references public.departments(id) on delete set null,
  code text not null,
  name text not null,
  kind public.location_kind not null default 'area',
  description text,
  is_demo boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, code)
);

-- ---------------------------------------------------------------------------
-- Assets: machines and equipment (rejestr maszyn)
-- ---------------------------------------------------------------------------
create type public.asset_status as enum ('in_service','maintenance','out_of_service','decommissioned');

create table public.assets (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  inventory_no text not null,
  name text not null,
  asset_type text not null default 'machine',
  manufacturer text,
  model text,
  serial_no text,
  production_year integer check (production_year is null or production_year between 1900 and 2200),
  location_id uuid references public.locations(id) on delete set null,
  department_id uuid references public.departments(id) on delete set null,
  status public.asset_status not null default 'in_service',
  photo_paths text[] not null default '{}',
  notes text,
  is_demo boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, inventory_no)
);

-- ---------------------------------------------------------------------------
-- Teams and shifts
-- ---------------------------------------------------------------------------
create table public.teams (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  department_id uuid references public.departments(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (org_id, name)
);

create table public.team_members (
  team_id uuid not null references public.teams(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  org_id uuid not null references public.organizations(id) on delete cascade,
  primary key (team_id, user_id)
);

create table public.shifts (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  start_time time not null,
  end_time time not null,
  -- ISO days 1=Mon..7=Sun
  days_of_week smallint[] not null default '{1,2,3,4,5}' check (days_of_week <@ '{1,2,3,4,5,6,7}'::smallint[]),
  is_production boolean not null default true,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (org_id, name)
);

-- ---------------------------------------------------------------------------
-- Invitations (e-mail, activation link, one-time code)
-- Only hashes of token/code are stored.
-- ---------------------------------------------------------------------------
create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  email text,
  full_name text,
  role public.app_role not null default 'worker',
  department_id uuid references public.departments(id) on delete set null,
  token_hash text not null unique,
  code_hash text not null unique,
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz,
  accepted_by uuid references public.profiles(id),
  revoked_at timestamptz,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Instructions
-- ---------------------------------------------------------------------------
create type public.instruction_category as enum (
  'workstation',      -- stanowiskowa
  'hse',              -- BHP
  'machine_operation',-- obsługa maszyn
  'production',       -- produkcyjna
  'quality',          -- jakościowa
  'smed',             -- przezbrojenie SMED
  'tpm',              -- utrzymanie ruchu TPM
  'five_s',           -- sprzątanie / 5S
  'warehouse',        -- magazynowa
  'packing_loading',  -- pakowanie i załadunek
  'emergency',        -- procedura awaryjna
  'custom'            -- niestandardowa
);

create type public.instruction_status as enum ('draft','in_review','approved','archived');
create type public.revision_status as enum ('draft','in_review','approved','rejected','superseded');

create table public.instructions (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  doc_number text not null,
  title text not null check (length(trim(title)) >= 3),
  category public.instruction_category not null,
  department_id uuid references public.departments(id) on delete set null,
  workstation text,
  asset_id uuid references public.assets(id) on delete set null,
  location_id uuid references public.locations(id) on delete set null,
  responsible_user_id uuid references public.profiles(id) on delete set null,
  language public.app_language not null default 'pl',
  status public.instruction_status not null default 'draft',
  published_revision_id uuid,
  is_demo boolean not null default false,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, doc_number)
);

create table public.instruction_revisions (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  instruction_id uuid not null references public.instructions(id) on delete cascade,
  revision_no integer not null check (revision_no >= 1),
  status public.revision_status not null default 'draft',
  -- content: { purpose, ppe[], hazards[], warnings[], steps[], videos[] } — validated in app and below
  content jsonb not null default '{"purpose":"","ppe":[],"hazards":[],"warnings":[],"steps":[],"videos":[]}'::jsonb,
  change_note text,
  ai_generated boolean not null default false,
  ai_provider text,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  submitted_at timestamptz,
  submitted_by uuid references public.profiles(id),
  approved_at timestamptz,
  approved_by uuid references public.profiles(id),
  rejected_reason text,
  unique (instruction_id, revision_no),
  check (jsonb_typeof(content) = 'object'),
  check (jsonb_typeof(content->'steps') = 'array'),
  check (status <> 'approved' or (approved_by is not null and approved_at is not null))
);

alter table public.instructions
  add constraint instructions_published_revision_fk
  foreign key (published_revision_id) references public.instruction_revisions(id) on delete set null;

create table public.instruction_acknowledgements (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  instruction_id uuid not null references public.instructions(id) on delete cascade,
  revision_id uuid not null references public.instruction_revisions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  acknowledged_at timestamptz not null default now(),
  device_id text,
  unique (revision_id, user_id)
);

create trigger trg_touch before update on public.locations for each row execute function app.touch_updated_at();
create trigger trg_touch before update on public.assets for each row execute function app.touch_updated_at();
create trigger trg_touch before update on public.instructions for each row execute function app.touch_updated_at();
create trigger trg_touch before update on public.instruction_revisions for each row execute function app.touch_updated_at();

-- Revisions: protect approval columns – approval only through approve_instruction_revision()
create or replace function app.protect_revision() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_setting('app.allow_revision_approval', true) = 'on' then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.status not in ('draft') then
      raise exception 'new revisions must start as draft' using errcode = '42501';
    end if;
    return new;
  end if;
  if old.status in ('approved','superseded') then
    raise exception 'approved revisions are immutable; create a new revision' using errcode = '42501';
  end if;
  if new.status is distinct from old.status and new.status in ('approved','superseded') then
    raise exception 'use approve_instruction_revision() to approve' using errcode = '42501';
  end if;
  if new.approved_by is distinct from old.approved_by or new.approved_at is distinct from old.approved_at then
    raise exception 'approval fields are managed by the system' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger trg_protect_revision before insert or update on public.instruction_revisions
  for each row execute function app.protect_revision();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.locations enable row level security;
alter table public.assets enable row level security;
alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.shifts enable row level security;
alter table public.invitations enable row level security;
alter table public.instructions enable row level security;
alter table public.instruction_revisions enable row level security;
alter table public.instruction_acknowledgements enable row level security;

create policy sel on public.locations for select to authenticated using (app.is_member(org_id));
create policy wr on public.locations for all to authenticated
  using (app.has_perm(org_id,'structure.manage')) with check (app.has_perm(org_id,'structure.manage'));

create policy sel on public.assets for select to authenticated using (app.is_member(org_id));
create policy wr on public.assets for all to authenticated
  using (app.has_perm(org_id,'structure.manage')) with check (app.has_perm(org_id,'structure.manage'));

create policy sel on public.teams for select to authenticated using (app.is_member(org_id));
create policy wr on public.teams for all to authenticated
  using (app.has_perm(org_id,'users.manage')) with check (app.has_perm(org_id,'users.manage'));
create policy sel on public.team_members for select to authenticated using (app.is_member(org_id));
create policy wr on public.team_members for all to authenticated
  using (app.has_perm(org_id,'users.manage')) with check (app.has_perm(org_id,'users.manage'));

create policy sel on public.shifts for select to authenticated using (app.is_member(org_id));
create policy wr on public.shifts for all to authenticated
  using (app.has_perm(org_id,'walks.manage')) with check (app.has_perm(org_id,'walks.manage'));

create policy sel on public.invitations for select to authenticated using (app.has_perm(org_id,'users.manage'));
create policy wr on public.invitations for all to authenticated
  using (app.has_perm(org_id,'users.manage')) with check (app.has_perm(org_id,'users.manage'));

-- Instructions: editors see everything; other members see only published (approved) instructions
create policy sel on public.instructions for select to authenticated
  using (app.has_perm(org_id,'instructions.edit')
         or (app.is_member(org_id) and published_revision_id is not null and status <> 'archived'));
create policy ins on public.instructions for insert to authenticated
  with check (app.has_perm(org_id,'instructions.edit'));
create policy upd on public.instructions for update to authenticated
  using (app.has_perm(org_id,'instructions.edit')) with check (app.has_perm(org_id,'instructions.edit'));

create policy sel on public.instruction_revisions for select to authenticated
  using (app.has_perm(org_id,'instructions.edit')
         or (app.is_member(org_id) and status = 'approved'));
create policy ins on public.instruction_revisions for insert to authenticated
  with check (app.has_perm(org_id,'instructions.edit'));
create policy upd on public.instruction_revisions for update to authenticated
  using (app.has_perm(org_id,'instructions.edit')) with check (app.has_perm(org_id,'instructions.edit'));
create policy del on public.instruction_revisions for delete to authenticated
  using (app.has_perm(org_id,'instructions.edit') and status = 'draft');

create policy sel on public.instruction_acknowledgements for select to authenticated
  using (user_id = auth.uid() or app.has_perm(org_id,'reports.view') or app.has_perm(org_id,'instructions.edit'));
create policy ins on public.instruction_acknowledgements for insert to authenticated
  with check (user_id = auth.uid() and app.is_member(org_id)
              and exists (select 1 from public.instruction_revisions r
                          where r.id = revision_id and r.instruction_id = instruction_acknowledgements.instruction_id
                            and r.org_id = instruction_acknowledgements.org_id and r.status = 'approved'));
