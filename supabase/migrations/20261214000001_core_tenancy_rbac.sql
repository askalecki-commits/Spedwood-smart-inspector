-- SPEDWOOD Smart Inspector
-- Migration 001: extensions, enums, tenancy (organizations), profiles, memberships, RBAC helpers.
-- Every business table carries org_id and is protected by Row Level Security.

create extension if not exists pgcrypto with schema extensions;

create schema if not exists app;
comment on schema app is 'Private helper functions (not exposed via the Data API).';
grant usage on schema app to authenticated, service_role, anon;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.app_role as enum (
  'super_admin',          -- Super Administrator (platform / whole organization)
  'company_admin',        -- Administrator firmy
  'operations_director',  -- Dyrektor operacyjny
  'production_manager',   -- Kierownik produkcji
  'maintenance_manager',  -- Kierownik utrzymania ruchu
  'hse_specialist',       -- Specjalista BHP
  'quality_specialist',   -- Specjalista jakości
  'auditor',              -- Audytor
  'shift_leader',         -- Lider zmiany
  'worker',               -- Pracownik
  'read_only'             -- Tylko odczyt
);

create type public.app_language as enum ('pl', 'en', 'uk', 'de');

-- ---------------------------------------------------------------------------
-- Organizations (tenants)
-- ---------------------------------------------------------------------------
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 2 and 200),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,62}$'),
  logo_path text,
  default_language public.app_language not null default 'pl',
  timezone text not null default 'Europe/Warsaw',
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.org_settings (
  org_id uuid primary key references public.organizations(id) on delete cascade,
  -- anti-fraud
  min_walk_duration_ratio numeric(4,2) not null default 0.30 check (min_walk_duration_ratio between 0 and 1),
  min_point_seconds integer not null default 10 check (min_point_seconds >= 0),
  min_seconds_between_points integer not null default 15 check (min_seconds_between_points >= 0),
  -- optional, point-in-time location verification (never continuous tracking)
  location_check_enabled boolean not null default false,
  -- data retention (GDPR / RODO), months; null = keep
  retention_months_media integer check (retention_months_media is null or retention_months_media >= 1),
  retention_months_audit integer check (retention_months_audit is null or retention_months_audit >= 12),
  -- notifications
  upcoming_walk_notice_minutes integer not null default 15 check (upcoming_walk_notice_minutes between 0 and 1440),
  issue_escalation_hours integer not null default 24 check (issue_escalation_hours between 1 and 8760),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Profiles (1:1 with auth.users)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text not null default '',
  language public.app_language not null default 'pl',
  theme text not null default 'system' check (theme in ('system','light','dark')),
  is_platform_admin boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function app.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name, language)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    coalesce(nullif(new.raw_user_meta_data->>'language','')::public.app_language, 'pl')
  )
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function app.handle_new_user();

-- ---------------------------------------------------------------------------
-- Org structure needed by memberships
-- ---------------------------------------------------------------------------
create table public.departments (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  code text not null,
  name text not null,
  description text,
  is_demo boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, code),
  unique (id, org_id)
);

create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.app_role not null default 'worker',
  active boolean not null default true,
  employee_no text,
  job_title text,
  department_id uuid references public.departments(id) on delete set null,
  deactivated_at timestamptz,
  deactivated_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, user_id)
);
create index memberships_user_idx on public.memberships(user_id) where active;

-- ---------------------------------------------------------------------------
-- RBAC: permission matrix
-- ---------------------------------------------------------------------------
create table public.role_permissions (
  role public.app_role not null,
  permission text not null,
  primary key (role, permission)
);

insert into public.role_permissions(role, permission)
select r::public.app_role, p from (values
  -- all permissions for super_admin and company_admin
  ('super_admin', array['org.manage','users.manage','structure.manage','instructions.edit','instructions.approve','checklists.manage','control_points.manage','qr.manage','walks.manage','walks.execute','walks.view_all','issues.manage','issues.view_all','reports.view','audit.view','settings.manage']),
  ('company_admin', array['org.manage','users.manage','structure.manage','instructions.edit','instructions.approve','checklists.manage','control_points.manage','qr.manage','walks.manage','walks.execute','walks.view_all','issues.manage','issues.view_all','reports.view','audit.view','settings.manage']),
  ('operations_director', array['structure.manage','instructions.edit','instructions.approve','checklists.manage','control_points.manage','qr.manage','walks.manage','walks.execute','walks.view_all','issues.manage','issues.view_all','reports.view','audit.view']),
  ('production_manager', array['structure.manage','instructions.edit','instructions.approve','checklists.manage','control_points.manage','qr.manage','walks.manage','walks.execute','walks.view_all','issues.manage','issues.view_all','reports.view']),
  ('maintenance_manager', array['structure.manage','instructions.edit','instructions.approve','checklists.manage','control_points.manage','qr.manage','walks.manage','walks.execute','walks.view_all','issues.manage','issues.view_all','reports.view']),
  ('hse_specialist', array['instructions.edit','instructions.approve','checklists.manage','control_points.manage','qr.manage','walks.manage','walks.execute','walks.view_all','issues.manage','issues.view_all','reports.view','audit.view']),
  ('quality_specialist', array['instructions.edit','instructions.approve','checklists.manage','control_points.manage','qr.manage','walks.manage','walks.execute','walks.view_all','issues.manage','issues.view_all','reports.view']),
  ('auditor', array['checklists.manage','walks.execute','walks.view_all','issues.view_all','reports.view','audit.view']),
  ('shift_leader', array['walks.execute','walks.view_all','issues.manage','issues.view_all','reports.view']),
  ('worker', array['walks.execute']),
  ('read_only', array['walks.view_all','issues.view_all','reports.view'])
) as t(r, perms), unnest(perms) as p;

-- ---------------------------------------------------------------------------
-- Helper functions used by RLS. SECURITY DEFINER to avoid recursive RLS on memberships.
-- ---------------------------------------------------------------------------
create or replace function app.is_member(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    where m.org_id = p_org and m.user_id = auth.uid() and m.active
  );
$$;

create or replace function app.user_org_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select m.org_id from public.memberships m where m.user_id = auth.uid() and m.active;
$$;

create or replace function app.current_role(p_org uuid) returns public.app_role
language sql stable security definer set search_path = '' as $$
  select m.role from public.memberships m
  where m.org_id = p_org and m.user_id = auth.uid() and m.active;
$$;

create or replace function app.has_perm(p_org uuid, p_perm text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.memberships m
    join public.role_permissions rp on rp.role = m.role
    where m.org_id = p_org and m.user_id = auth.uid() and m.active and rp.permission = p_perm
  );
$$;

grant execute on function app.is_member(uuid), app.user_org_ids(), app.current_role(uuid), app.has_perm(uuid, text)
  to authenticated, service_role;

-- updated_at maintenance
create or replace function app.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger trg_touch before update on public.organizations for each row execute function app.touch_updated_at();
create trigger trg_touch before update on public.org_settings for each row execute function app.touch_updated_at();
create trigger trg_touch before update on public.profiles for each row execute function app.touch_updated_at();
create trigger trg_touch before update on public.departments for each row execute function app.touch_updated_at();
create trigger trg_touch before update on public.memberships for each row execute function app.touch_updated_at();

-- Create default settings row for every new org
create or replace function app.org_after_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.org_settings(org_id) values (new.id) on conflict do nothing;
  return new;
end $$;
create trigger trg_org_settings after insert on public.organizations for each row execute function app.org_after_insert();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.organizations enable row level security;
alter table public.org_settings enable row level security;
alter table public.profiles enable row level security;
alter table public.departments enable row level security;
alter table public.memberships enable row level security;
alter table public.role_permissions enable row level security;

create policy org_select on public.organizations for select to authenticated
  using (id in (select app.user_org_ids()));
create policy org_update on public.organizations for update to authenticated
  using (app.has_perm(id, 'org.manage')) with check (app.has_perm(id, 'org.manage'));
-- organizations are created only by service role (provisioning / platform admin)

create policy settings_select on public.org_settings for select to authenticated
  using (app.is_member(org_id));
create policy settings_update on public.org_settings for update to authenticated
  using (app.has_perm(org_id, 'settings.manage')) with check (app.has_perm(org_id, 'settings.manage'));

-- Profiles: self, plus co-members of any shared organization (names in reports)
create policy profiles_select on public.profiles for select to authenticated
  using (
    id = auth.uid()
    or exists (select 1 from public.memberships m
               where m.user_id = profiles.id and m.org_id in (select app.user_org_ids()))
  );
create policy profiles_update_self on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- Prevent users from escalating themselves to platform admin
create or replace function app.protect_profile_columns() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.is_platform_admin is distinct from old.is_platform_admin
     and coalesce(auth.role(), '') <> 'service_role'
     and current_user not in ('postgres', 'supabase_admin') then
    raise exception 'is_platform_admin can only be changed by the platform' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger trg_protect_profile before update on public.profiles
  for each row execute function app.protect_profile_columns();

create policy departments_select on public.departments for select to authenticated
  using (app.is_member(org_id));
create policy departments_write on public.departments for all to authenticated
  using (app.has_perm(org_id, 'structure.manage')) with check (app.has_perm(org_id, 'structure.manage'));

create policy memberships_select on public.memberships for select to authenticated
  using (user_id = auth.uid() or app.is_member(org_id));
create policy memberships_update on public.memberships for update to authenticated
  using (app.has_perm(org_id, 'users.manage')) with check (app.has_perm(org_id, 'users.manage'));
-- memberships are created via accept_invitation() RPC or service role; never deleted (deactivate instead)

create or replace function app.protect_membership() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(auth.role(), '') = 'service_role' or auth.uid() is null then
    return new;
  end if;
  if new.org_id <> old.org_id or new.user_id <> old.user_id then
    raise exception 'org_id/user_id are immutable' using errcode = '42501';
  end if;
  -- Only super_admin may grant/revoke super_admin
  if (new.role = 'super_admin' or old.role = 'super_admin') and new.role is distinct from old.role
     and app.current_role(new.org_id) <> 'super_admin' then
    raise exception 'only a super administrator can change super administrator role' using errcode = '42501';
  end if;
  -- Nobody can deactivate or demote themselves (prevents locking out the last admin by mistake)
  if new.user_id = auth.uid() and (new.active is distinct from old.active or new.role is distinct from old.role) then
    raise exception 'you cannot change your own role or status' using errcode = '42501';
  end if;
  if new.active is false and old.active is true then
    new.deactivated_at := now();
    new.deactivated_by := auth.uid();
  elsif new.active is true and old.active is false then
    new.deactivated_at := null;
    new.deactivated_by := null;
  end if;
  return new;
end $$;
create trigger trg_protect_membership before update on public.memberships
  for each row execute function app.protect_membership();

create policy role_permissions_select on public.role_permissions for select to authenticated using (true);
