-- ============================================================================
-- Volunteer Hours Tracker — Phase 1 Schema & Strict Row Level Security
-- Target: Philippine CLEP 1 Law Student Pilot (Rule 138-A)
-- Extensible to: CLEP 2 & IBP Volunteer Lawyers' Pro Bono Service
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Profiles Table
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  full_name text not null check (char_length(trim(full_name)) >= 2),
  role text not null default 'student'
    check (role in ('student', 'lawyer', 'admin')),
  program_track text not null default 'clep_1'
    check (program_track in ('clep_1', 'clep_2', 'ibp_volunteer')),
  school_or_chapter text not null default 'Law School Legal Aid Clinic',
  student_or_roll_number text,
  cohort_label text not null default 'CLEP 1 — AY 2026–2027',
  required_hours numeric(6, 2) not null default 60.00
    check (required_hours > 0 and required_hours <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is
  'Participant and administrator profiles. Extensible across CLEP 1, CLEP 2, and IBP volunteer lawyers.';
comment on column public.profiles.school_or_chapter is
  'Law school legal aid clinic for CLEP students, or IBP Chapter for volunteer lawyers.';
comment on column public.profiles.student_or_roll_number is
  'CLEP Certification / Student ID number, or Supreme Court Roll of Attorneys number for IBP lawyers.';

-- ----------------------------------------------------------------------------
-- 2. Hour Logs Table
-- ----------------------------------------------------------------------------
create table if not exists public.hour_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  program_track text not null default 'clep_1'
    check (program_track in ('clep_1', 'clep_2', 'ibp_volunteer')),
  activity_date date not null,
  start_time time,
  end_time time,
  hours numeric(5, 2) not null check (hours > 0 and hours <= 24),
  category text not null check (
    category in (
      'client_intake',
      'legal_research',
      'pleading_drafting',
      'court_observation',
      'community_legal_ed',
      'mediation_adr',
      'pro_bono_counsel',
      'other'
    )
  ),
  clinic_or_site text not null check (char_length(trim(clinic_or_site)) >= 2),
  supervising_lawyer text not null check (char_length(trim(supervising_lawyer)) >= 2),
  description text not null check (char_length(trim(description)) >= 10),
  evidence_reference text,

  -- Approval workflow
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  review_notes text,

  -- Verification & audit metadata (authoritatively captured by Cloudflare Worker)
  consent_recorded boolean not null check (consent_recorded = true),
  consent_version text not null default 'v1.0-clep-ph',
  submitted_at_utc timestamptz not null default now(),
  submitted_at_manila text not null default (
    to_char(now() at time zone 'Asia/Manila', 'YYYY-MM-DD"T"HH24:MI:SS"+08:00"')
  ),
  submitted_ip text,
  submitted_user_agent text,
  submitted_device_summary text,
  verification_source text not null default 'worker'
    check (verification_source in ('worker', 'direct_rls')),

  -- Optional Google Sheets audit mirror metadata
  sheets_synced_at timestamptz,
  sheets_row_ref text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint hour_logs_time_order_check
    check (start_time is null or end_time is null or end_time > start_time)
);

comment on table public.hour_logs is
  'Immutable-audit volunteer hour ledger with mandatory consent and Asia/Manila verification metadata.';

-- ----------------------------------------------------------------------------
-- 3. Indexes
-- ----------------------------------------------------------------------------
create index if not exists idx_profiles_role_track
  on public.profiles (role, program_track);

create index if not exists idx_hour_logs_user_date
  on public.hour_logs (user_id, activity_date desc, created_at desc);

create index if not exists idx_hour_logs_status_created
  on public.hour_logs (status, created_at desc);

create index if not exists idx_hour_logs_activity_date
  on public.hour_logs (activity_date desc);

-- ----------------------------------------------------------------------------
-- 4. Security-Definer Helper Functions (Prevent RLS Recursion)
-- ----------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role
  from public.profiles
  where id = auth.uid()
  limit 1;
$$;

create or replace function public.current_user_required_hours()
returns numeric
language sql
stable
security definer
set search_path = public
as $$
  select required_hours
  from public.profiles
  where id = auth.uid()
  limit 1;
$$;

create or replace function public.is_privileged_context()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    current_user in ('postgres', 'supabase_admin')
    or coalesce(auth.role(), '') = 'service_role'
    or public.is_admin();
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

revoke all on function public.current_user_role() from public;
grant execute on function public.current_user_role() to authenticated;

revoke all on function public.current_user_required_hours() from public;
grant execute on function public.current_user_required_hours() to authenticated;

revoke all on function public.is_privileged_context() from public;
grant execute on function public.is_privileged_context() to authenticated;

-- ----------------------------------------------------------------------------
-- 5. Timestamp, Auto-Provisioning, and Field-Immutability Triggers
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_hour_logs_updated_at on public.hour_logs;
create trigger trg_hour_logs_updated_at
  before update on public.hour_logs
  for each row execute function public.set_updated_at();

-- Auto-create a non-privileged participant profile on new auth.users signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_full_name text;
  v_track text;
begin
  v_full_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    split_part(coalesce(new.email, 'participant'), '@', 1)
  );

  v_track := case
    when (new.raw_user_meta_data ->> 'program_track') in ('clep_1', 'clep_2', 'ibp_volunteer')
      then new.raw_user_meta_data ->> 'program_track'
    else 'clep_1'
  end;

  insert into public.profiles (
    id,
    email,
    full_name,
    role,
    program_track,
    school_or_chapter,
    student_or_roll_number
  )
  values (
    new.id,
    coalesce(new.email, new.id::text || '@unknown.local'),
    v_full_name,
    'student', -- Never honor client-supplied role during self-registration
    v_track,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'school_or_chapter'), ''), 'Law School Legal Aid Clinic'),
    nullif(trim(new.raw_user_meta_data ->> 'student_or_roll_number'), '')
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Belt-and-suspenders guard: non-admins cannot alter role or required_hours
create or replace function public.guard_profile_sensitive_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_privileged_context() then
    if new.role is distinct from old.role then
      raise exception 'Students and participants cannot modify profile role.'
        using errcode = '42501';
    end if;

    if new.required_hours is distinct from old.required_hours then
      raise exception 'Only clinic administrators can modify required_hours.'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_profiles_guard_sensitive on public.profiles;
create trigger trg_profiles_guard_sensitive
  before update on public.profiles
  for each row execute function public.guard_profile_sensitive_columns();

-- Belt-and-suspenders guard: non-admins cannot edit non-pending logs or tamper with audit/review fields
create or replace function public.guard_hour_log_student_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_privileged_context() then
    if old.status <> 'pending' then
      raise exception 'Only pending hour logs can be edited by participants.'
        using errcode = '42501';
    end if;

    if new.user_id is distinct from old.user_id
       or new.status is distinct from 'pending'
       or new.reviewed_by is distinct from old.reviewed_by
       or new.reviewed_at is distinct from old.reviewed_at
       or new.review_notes is distinct from old.review_notes
       or new.consent_recorded is distinct from old.consent_recorded
       or new.consent_version is distinct from old.consent_version
       or new.submitted_at_utc is distinct from old.submitted_at_utc
       or new.submitted_at_manila is distinct from old.submitted_at_manila
       or new.submitted_ip is distinct from old.submitted_ip
       or new.submitted_user_agent is distinct from old.submitted_user_agent
       or new.submitted_device_summary is distinct from old.submitted_device_summary
       or new.verification_source is distinct from old.verification_source
       or new.sheets_synced_at is distinct from old.sheets_synced_at
       or new.sheets_row_ref is distinct from old.sheets_row_ref
    then
      raise exception 'Participants cannot modify status, review, or verification audit fields.'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_hour_logs_guard_student_update on public.hour_logs;
create trigger trg_hour_logs_guard_student_update
  before update on public.hour_logs
  for each row execute function public.guard_hour_log_student_update();

-- ----------------------------------------------------------------------------
-- 6. Strict Row Level Security (RLS) Policies
-- ----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.profiles force row level security;

alter table public.hour_logs enable row level security;
alter table public.hour_logs force row level security;

-- ---- PROFILES POLICIES ----
drop policy if exists profiles_select_own_or_admin on public.profiles;
create policy profiles_select_own_or_admin
  on public.profiles
  for select
  to authenticated
  using (id = auth.uid() or public.is_admin());

drop policy if exists profiles_insert_own_student on public.profiles;
create policy profiles_insert_own_student
  on public.profiles
  for insert
  to authenticated
  with check (
    (id = auth.uid() and role = 'student')
    or public.is_admin()
  );

drop policy if exists profiles_update_own_excluding_role on public.profiles;
create policy profiles_update_own_excluding_role
  on public.profiles
  for update
  to authenticated
  using (id = auth.uid())
  with check (
    id = auth.uid()
    and role = public.current_user_role()
    and required_hours = public.current_user_required_hours()
  );

drop policy if exists profiles_admin_update on public.profiles;
create policy profiles_admin_update
  on public.profiles
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists profiles_admin_delete on public.profiles;
create policy profiles_admin_delete
  on public.profiles
  for delete
  to authenticated
  using (public.is_admin());

-- ---- HOUR_LOGS POLICIES ----
drop policy if exists hour_logs_select_own_or_admin on public.hour_logs;
create policy hour_logs_select_own_or_admin
  on public.hour_logs
  for select
  to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists hour_logs_insert_own_pending on public.hour_logs;
create policy hour_logs_insert_own_pending
  on public.hour_logs
  for insert
  to authenticated
  with check (
    user_id = auth.uid()
    and status = 'pending'
    and consent_recorded = true
    and reviewed_by is null
    and reviewed_at is null
    and review_notes is null
  );

drop policy if exists hour_logs_update_own_pending on public.hour_logs;
create policy hour_logs_update_own_pending
  on public.hour_logs
  for update
  to authenticated
  using (user_id = auth.uid() and status = 'pending')
  with check (
    user_id = auth.uid()
    and status = 'pending'
    and consent_recorded = true
    and reviewed_by is null
    and reviewed_at is null
    and review_notes is null
  );

drop policy if exists hour_logs_delete_own_pending on public.hour_logs;
create policy hour_logs_delete_own_pending
  on public.hour_logs
  for delete
  to authenticated
  using (user_id = auth.uid() and status = 'pending');

drop policy if exists hour_logs_admin_update on public.hour_logs;
create policy hour_logs_admin_update
  on public.hour_logs
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists hour_logs_admin_delete on public.hour_logs;
create policy hour_logs_admin_delete
  on public.hour_logs
  for delete
  to authenticated
  using (public.is_admin());

-- ----------------------------------------------------------------------------
-- 7. Reporting View (Respects Caller RLS via security_invoker)
-- ----------------------------------------------------------------------------
create or replace view public.participant_hour_totals
with (security_invoker = true)
as
select
  p.id as user_id,
  p.full_name,
  p.email,
  p.role,
  p.program_track,
  p.school_or_chapter,
  p.student_or_roll_number,
  p.cohort_label,
  p.required_hours,
  coalesce(sum(l.hours) filter (where l.status = 'approved'), 0)::numeric(6, 2) as approved_hours,
  coalesce(sum(l.hours) filter (where l.status = 'pending'), 0)::numeric(6, 2) as pending_hours,
  coalesce(sum(l.hours) filter (where l.status = 'rejected'), 0)::numeric(6, 2) as rejected_hours,
  greatest(
    p.required_hours - coalesce(sum(l.hours) filter (where l.status = 'approved'), 0),
    0
  )::numeric(6, 2) as remaining_hours,
  count(l.id) as total_entries
from public.profiles p
left join public.hour_logs l on l.user_id = p.id
group by p.id;
