-- ============================================================================
-- CLEP Volunteer Hours Tracker — Live Schema, RLS, SECURITY DEFINER RPCs & Storage
-- Target: Clinical Legal Education Program (CLEP) Students — 60-Hour Completion
-- ============================================================================
-- Idempotent migration: safe to run on a fresh Supabase project or re-run cleanly.
-- All sensitive table access is locked behind RLS + revoked anon/authenticated
-- table privileges, with controlled SECURITY DEFINER RPC entrypoints.
-- ============================================================================

-- 1. Extensions
create extension if not exists pgcrypto with schema extensions;

-- 2. Tables
create table if not exists public.app_settings (
  key text primary key,
  value text not null
);

create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(trim(full_name)) >= 2),
  username text unique not null check (
    username = lower(trim(username))
    and username ~ '^[a-z0-9._-]{3,32}$'
  ),
  password_hash text not null,
  completion_proof_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.clep_logs (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  clep_date date not null,
  time_in text not null,
  time_out text not null,
  exact_minutes int not null check (exact_minutes > 0 and exact_minutes <= 1440),
  exact_hours numeric(6,2) not null check (exact_hours > 0 and exact_hours <= 24),
  place_name text not null check (char_length(trim(place_name)) >= 2),
  place_address text not null check (char_length(trim(place_address)) >= 2),
  activity text not null check (char_length(trim(activity)) >= 3),
  photo_url text,
  logged_at_manila text not null,
  ip_address text,
  location text,
  isp text,
  device_model text,
  os_browser text,
  user_agent text,
  created_at timestamptz not null default now()
);

create table if not exists public.planned_shifts (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  shift_date date not null,
  time_in text not null,
  time_out text not null,
  place_name text not null check (char_length(trim(place_name)) >= 2),
  place_address text not null check (char_length(trim(place_address)) >= 2),
  planned_activity text not null check (char_length(trim(planned_activity)) >= 2),
  stage text not null default 'upcoming' check (stage in ('upcoming', 'in_progress', 'completed')),
  created_at timestamptz not null default now()
);

create table if not exists public.login_logs (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  username text not null,
  full_name text not null,
  logged_in_at_manila text not null,
  ip_address text,
  location text,
  isp text,
  device_model text,
  os_browser text,
  user_agent text,
  created_at timestamptz not null default now()
);

create table if not exists public.log_reactions (
  id uuid primary key default gen_random_uuid(),
  log_id uuid not null references public.clep_logs(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (log_id, student_id)
);

-- 3. Indexes (Foreign Keys + High-Frequency Query Paths)
create index if not exists idx_clep_logs_student_date_created
  on public.clep_logs (student_id, clep_date desc, created_at desc);

create index if not exists idx_clep_logs_created_desc
  on public.clep_logs (created_at desc);

create index if not exists idx_planned_shifts_student_date
  on public.planned_shifts (student_id, shift_date asc, created_at desc);

create index if not exists idx_login_logs_student_created
  on public.login_logs (student_id, created_at desc);

create index if not exists idx_login_logs_created_desc
  on public.login_logs (created_at desc);

create index if not exists idx_log_reactions_log_id
  on public.log_reactions (log_id);

create index if not exists idx_log_reactions_student_id
  on public.log_reactions (student_id);

-- 4. Row Level Security & Least-Privilege Table Grants
-- Direct REST table queries from anon/authenticated are completely blocked.
-- Every application read and mutation executes via controlled SECURITY DEFINER RPCs.
alter table public.app_settings enable row level security;
alter table public.students enable row level security;
alter table public.clep_logs enable row level security;
alter table public.planned_shifts enable row level security;
alter table public.login_logs enable row level security;
alter table public.log_reactions enable row level security;

revoke all on table
  public.app_settings,
  public.students,
  public.clep_logs,
  public.planned_shifts,
  public.login_logs,
  public.log_reactions
from anon, authenticated, public;

-- 5. Default Settings Seed (Generates cryptographically random secrets if absent;
--    override via supabase/seed.local.sql or manual UPDATE in Supabase SQL Editor)
insert into public.app_settings (key, value)
values
  ('admin_passcode', 'CLEP-' || upper(substr(encode(extensions.gen_random_bytes(4), 'hex'), 1, 8))),
  ('sheet_export_token', substr(replace(replace(encode(extensions.gen_random_bytes(24), 'base64'), '+', 'A'), '/', 'B'), 1, 24))
on conflict (key) do nothing;

-- 6. Helper: Format current Asia/Manila timestamp deterministically
create or replace function public.format_manila_now()
returns text
language sql
volatile
set search_path = public, extensions
as $$
  select to_char(now() at time zone 'Asia/Manila', 'Mon DD, YYYY, HH12:MI:SS AM') || ' PHT';
$$;

-- 7. SECURITY DEFINER RPCs

-- 7a. signup_student
create or replace function public.signup_student(
  p_full_name text,
  p_username text,
  p_password text,
  p_telemetry jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_full_name text := trim(coalesce(p_full_name, ''));
  v_username text := lower(trim(coalesce(p_username, '')));
  v_password text := coalesce(p_password, '');
  v_student public.students%rowtype;
  v_manila text := coalesce(
    nullif(trim(p_telemetry ->> 'logged_at_manila'), ''),
    public.format_manila_now()
  );
begin
  if char_length(v_full_name) < 2 then
    raise exception 'Please enter your full name (at least 2 characters).' using errcode = '22023';
  end if;

  if v_username !~ '^[a-z0-9._-]{3,32}$' then
    raise exception 'Username must be 3-32 characters (letters, numbers, ., _, or - only).' using errcode = '22023';
  end if;

  if char_length(v_password) < 6 then
    raise exception 'Password must be at least 6 characters long.' using errcode = '22023';
  end if;

  if exists (select 1 from public.students where username = v_username) then
    raise exception 'Username "@%" is already taken. Please pick another username.', v_username using errcode = '23505';
  end if;

  insert into public.students (full_name, username, password_hash)
  values (
    v_full_name,
    v_username,
    extensions.crypt(v_password, extensions.gen_salt('bf', 10))
  )
  returning * into v_student;

  insert into public.login_logs (
    student_id,
    username,
    full_name,
    logged_in_at_manila,
    ip_address,
    location,
    isp,
    device_model,
    os_browser,
    user_agent
  )
  values (
    v_student.id,
    v_student.username,
    v_student.full_name,
    v_manila,
    nullif(trim(p_telemetry ->> 'ip_address'), ''),
    nullif(trim(p_telemetry ->> 'location'), ''),
    nullif(trim(p_telemetry ->> 'isp'), ''),
    nullif(trim(p_telemetry ->> 'device_model'), ''),
    nullif(trim(p_telemetry ->> 'os_browser'), ''),
    nullif(trim(p_telemetry ->> 'user_agent'), '')
  );

  return jsonb_build_object(
    'id', v_student.id,
    'full_name', v_student.full_name,
    'username', v_student.username,
    'completion_proof_url', v_student.completion_proof_url,
    'created_at', v_student.created_at
  );
end;
$$;

-- 7b. login_student
create or replace function public.login_student(
  p_username text,
  p_password text,
  p_telemetry jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_username text := lower(trim(coalesce(p_username, '')));
  v_password text := coalesce(p_password, '');
  v_student public.students%rowtype;
  v_manila text := coalesce(
    nullif(trim(p_telemetry ->> 'logged_at_manila'), ''),
    public.format_manila_now()
  );
begin
  select * into v_student
  from public.students
  where username = v_username
  limit 1;

  if not found or v_student.password_hash <> extensions.crypt(v_password, v_student.password_hash) then
    raise exception 'Invalid username or password. Please try again.' using errcode = '28P01';
  end if;

  insert into public.login_logs (
    student_id,
    username,
    full_name,
    logged_in_at_manila,
    ip_address,
    location,
    isp,
    device_model,
    os_browser,
    user_agent
  )
  values (
    v_student.id,
    v_student.username,
    v_student.full_name,
    v_manila,
    nullif(trim(p_telemetry ->> 'ip_address'), ''),
    nullif(trim(p_telemetry ->> 'location'), ''),
    nullif(trim(p_telemetry ->> 'isp'), ''),
    nullif(trim(p_telemetry ->> 'device_model'), ''),
    nullif(trim(p_telemetry ->> 'os_browser'), ''),
    nullif(trim(p_telemetry ->> 'user_agent'), '')
  );

  return jsonb_build_object(
    'id', v_student.id,
    'full_name', v_student.full_name,
    'username', v_student.username,
    'completion_proof_url', v_student.completion_proof_url,
    'created_at', v_student.created_at
  );
end;
$$;

-- 7c. get_student_portal_data (loads student profile, own logs, planned shifts, and cohort social feed)
create or replace function public.get_student_portal_data(
  p_student_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_student public.students%rowtype;
  v_own_logs jsonb;
  v_planned_shifts jsonb;
  v_cohort_feed jsonb;
  v_total_minutes int;
begin
  select * into v_student
  from public.students
  where id = p_student_id;

  if not found then
    raise exception 'Student session not found. Please sign in again.' using errcode = 'P0002';
  end if;

  select coalesce(sum(exact_minutes), 0)::int
  into v_total_minutes
  from public.clep_logs
  where student_id = p_student_id;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', l.id,
        'student_id', l.student_id,
        'clep_date', l.clep_date,
        'time_in', l.time_in,
        'time_out', l.time_out,
        'exact_minutes', l.exact_minutes,
        'exact_hours', l.exact_hours,
        'place_name', l.place_name,
        'place_address', l.place_address,
        'activity', l.activity,
        'photo_url', l.photo_url,
        'logged_at_manila', l.logged_at_manila,
        'created_at', l.created_at
      )
      order by l.clep_date desc, l.created_at desc
    ),
    '[]'::jsonb
  )
  into v_own_logs
  from public.clep_logs l
  where l.student_id = p_student_id;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', ps.id,
        'student_id', ps.student_id,
        'shift_date', ps.shift_date,
        'time_in', ps.time_in,
        'time_out', ps.time_out,
        'place_name', ps.place_name,
        'place_address', ps.place_address,
        'planned_activity', ps.planned_activity,
        'stage', ps.stage,
        'created_at', ps.created_at
      )
      order by ps.shift_date asc, ps.created_at desc
    ),
    '[]'::jsonb
  )
  into v_planned_shifts
  from public.planned_shifts ps
  where ps.student_id = p_student_id;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', f.id,
        'student_id', f.student_id,
        'full_name', f.full_name,
        'username', f.username,
        'clep_date', f.clep_date,
        'time_in', f.time_in,
        'time_out', f.time_out,
        'exact_minutes', f.exact_minutes,
        'exact_hours', f.exact_hours,
        'place_name', f.place_name,
        'place_address', f.place_address,
        'activity', f.activity,
        'photo_url', f.photo_url,
        'logged_at_manila', f.logged_at_manila,
        'created_at', f.created_at,
        'reaction_count', f.reaction_count,
        'reacted_by_me', f.reacted_by_me
      )
      order by f.created_at desc
    ),
    '[]'::jsonb
  )
  into v_cohort_feed
  from (
    select
      l.id,
      l.student_id,
      s.full_name,
      s.username,
      l.clep_date,
      l.time_in,
      l.time_out,
      l.exact_minutes,
      l.exact_hours,
      l.place_name,
      l.place_address,
      l.activity,
      l.photo_url,
      l.logged_at_manila,
      l.created_at,
      coalesce(r.cnt, 0)::int as reaction_count,
      coalesce(mr.reacted, false) as reacted_by_me
    from public.clep_logs l
    join public.students s on s.id = l.student_id
    left join (
      select log_id, count(*) as cnt
      from public.log_reactions
      group by log_id
    ) r on r.log_id = l.id
    left join (
      select log_id, true as reacted
      from public.log_reactions
      where student_id = p_student_id
    ) mr on mr.log_id = l.id
    order by l.created_at desc
    limit 200
  ) f;

  return jsonb_build_object(
    'student', jsonb_build_object(
      'id', v_student.id,
      'full_name', v_student.full_name,
      'username', v_student.username,
      'completion_proof_url', v_student.completion_proof_url,
      'created_at', v_student.created_at
    ),
    'total_minutes', v_total_minutes,
    'total_hours', round(v_total_minutes::numeric / 60.0, 2),
    'own_logs', v_own_logs,
    'planned_shifts', v_planned_shifts,
    'cohort_feed', v_cohort_feed
  );
end;
$$;

-- 7d. create_clep_log
create or replace function public.create_clep_log(
  p_student_id uuid,
  p_clep_date date,
  p_time_in text,
  p_time_out text,
  p_exact_minutes int,
  p_exact_hours numeric,
  p_place_name text,
  p_place_address text,
  p_activity text,
  p_photo_url text default null,
  p_telemetry jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_student public.students%rowtype;
  v_log public.clep_logs%rowtype;
  v_calc_hours numeric(6,2);
  v_manila text := coalesce(
    nullif(trim(p_telemetry ->> 'logged_at_manila'), ''),
    public.format_manila_now()
  );
begin
  select * into v_student from public.students where id = p_student_id;
  if not found then
    raise exception 'Student account not found.' using errcode = 'P0002';
  end if;

  if p_exact_minutes is null or p_exact_minutes <= 0 or p_exact_minutes > 1440 then
    raise exception 'Exact duration must be between 1 minute and 24 hours.' using errcode = '22023';
  end if;

  v_calc_hours := round(p_exact_minutes::numeric / 60.0, 2);

  insert into public.clep_logs (
    student_id,
    clep_date,
    time_in,
    time_out,
    exact_minutes,
    exact_hours,
    place_name,
    place_address,
    activity,
    photo_url,
    logged_at_manila,
    ip_address,
    location,
    isp,
    device_model,
    os_browser,
    user_agent
  )
  values (
    p_student_id,
    p_clep_date,
    trim(p_time_in),
    trim(p_time_out),
    p_exact_minutes,
    coalesce(v_calc_hours, p_exact_hours),
    trim(p_place_name),
    trim(p_place_address),
    trim(p_activity),
    nullif(trim(coalesce(p_photo_url, '')), ''),
    v_manila,
    nullif(trim(p_telemetry ->> 'ip_address'), ''),
    nullif(trim(p_telemetry ->> 'location'), ''),
    nullif(trim(p_telemetry ->> 'isp'), ''),
    nullif(trim(p_telemetry ->> 'device_model'), ''),
    nullif(trim(p_telemetry ->> 'os_browser'), ''),
    nullif(trim(p_telemetry ->> 'user_agent'), '')
  )
  returning * into v_log;

  return jsonb_build_object(
    'id', v_log.id,
    'student_id', v_log.student_id,
    'full_name', v_student.full_name,
    'username', v_student.username,
    'clep_date', v_log.clep_date,
    'time_in', v_log.time_in,
    'time_out', v_log.time_out,
    'exact_minutes', v_log.exact_minutes,
    'exact_hours', v_log.exact_hours,
    'place_name', v_log.place_name,
    'place_address', v_log.place_address,
    'activity', v_log.activity,
    'photo_url', v_log.photo_url,
    'logged_at_manila', v_log.logged_at_manila,
    'created_at', v_log.created_at,
    'reaction_count', 0,
    'reacted_by_me', false
  );
end;
$$;

-- 7e. delete_own_clep_log
create or replace function public.delete_own_clep_log(
  p_log_id uuid,
  p_student_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_deleted_count int;
begin
  delete from public.clep_logs
  where id = p_log_id
    and student_id = p_student_id;

  get diagnostics v_deleted_count = row_count;
  if v_deleted_count = 0 then
    raise exception 'Log entry not found or does not belong to your account.' using errcode = 'P0002';
  end if;

  return true;
end;
$$;

-- 7f. save_completion_proof (enforces >= 60.00 hours server-side)
create or replace function public.save_completion_proof(
  p_student_id uuid,
  p_url text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_total_minutes int;
  v_student public.students%rowtype;
begin
  select coalesce(sum(exact_minutes), 0)::int
  into v_total_minutes
  from public.clep_logs
  where student_id = p_student_id;

  if v_total_minutes < 3600 then
    raise exception 'Proof of Completion unlocks automatically once you reach 60.00 credited hours (currently % hrs).',
      round(v_total_minutes::numeric / 60.0, 2)
      using errcode = '42501';
  end if;

  if nullif(trim(coalesce(p_url, '')), '') is null then
    raise exception 'Please provide a valid completion proof URL.' using errcode = '22023';
  end if;

  update public.students
  set completion_proof_url = trim(p_url)
  where id = p_student_id
  returning * into v_student;

  if not found then
    raise exception 'Student account not found.' using errcode = 'P0002';
  end if;

  return jsonb_build_object(
    'id', v_student.id,
    'full_name', v_student.full_name,
    'username', v_student.username,
    'completion_proof_url', v_student.completion_proof_url,
    'created_at', v_student.created_at
  );
end;
$$;

-- 7g. manage_planned_shift
create or replace function public.manage_planned_shift(
  p_action text,
  p_student_id uuid,
  p_shift_id uuid default null,
  p_shift_date date default null,
  p_time_in text default null,
  p_time_out text default null,
  p_place_name text default null,
  p_place_address text default null,
  p_planned_activity text default null,
  p_stage text default 'upcoming'
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_shift public.planned_shifts%rowtype;
  v_stage text := coalesce(nullif(trim(p_stage), ''), 'upcoming');
begin
  if not exists (select 1 from public.students where id = p_student_id) then
    raise exception 'Student account not found.' using errcode = 'P0002';
  end if;

  if p_action = 'create' then
    insert into public.planned_shifts (
      student_id,
      shift_date,
      time_in,
      time_out,
      place_name,
      place_address,
      planned_activity,
      stage
    )
    values (
      p_student_id,
      p_shift_date,
      trim(p_time_in),
      trim(p_time_out),
      trim(p_place_name),
      trim(p_place_address),
      trim(p_planned_activity),
      v_stage
    )
    returning * into v_shift;

    return to_jsonb(v_shift);

  elsif p_action = 'update' then
    update public.planned_shifts
    set
      shift_date = coalesce(p_shift_date, shift_date),
      time_in = coalesce(nullif(trim(p_time_in), ''), time_in),
      time_out = coalesce(nullif(trim(p_time_out), ''), time_out),
      place_name = coalesce(nullif(trim(p_place_name), ''), place_name),
      place_address = coalesce(nullif(trim(p_place_address), ''), place_address),
      planned_activity = coalesce(nullif(trim(p_planned_activity), ''), planned_activity),
      stage = coalesce(nullif(trim(p_stage), ''), stage)
    where id = p_shift_id
      and student_id = p_student_id
    returning * into v_shift;

    if not found then
      raise exception 'Planned shift not found.' using errcode = 'P0002';
    end if;

    return to_jsonb(v_shift);

  elsif p_action = 'move_stage' then
    if v_stage not in ('upcoming', 'in_progress', 'completed') then
      raise exception 'Invalid stage "%".', v_stage using errcode = '22023';
    end if;

    update public.planned_shifts
    set stage = v_stage
    where id = p_shift_id
      and student_id = p_student_id
    returning * into v_shift;

    if not found then
      raise exception 'Planned shift not found.' using errcode = 'P0002';
    end if;

    return to_jsonb(v_shift);

  elsif p_action = 'delete' then
    delete from public.planned_shifts
    where id = p_shift_id
      and student_id = p_student_id;

    return jsonb_build_object('deleted', true, 'id', p_shift_id);

  else
    raise exception 'Unsupported planned shift action "%".', p_action using errcode = '22023';
  end if;
end;
$$;

-- 7h. toggle_log_reaction
create or replace function public.toggle_log_reaction(
  p_log_id uuid,
  p_student_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_reacted boolean;
  v_count int;
begin
  if not exists (select 1 from public.clep_logs where id = p_log_id) then
    raise exception 'Log entry not found.' using errcode = 'P0002';
  end if;

  if not exists (select 1 from public.students where id = p_student_id) then
    raise exception 'Student account not found.' using errcode = 'P0002';
  end if;

  if exists (
    select 1 from public.log_reactions
    where log_id = p_log_id and student_id = p_student_id
  ) then
    delete from public.log_reactions
    where log_id = p_log_id and student_id = p_student_id;
    v_reacted := false;
  else
    insert into public.log_reactions (log_id, student_id)
    values (p_log_id, p_student_id)
    on conflict (log_id, student_id) do nothing;
    v_reacted := true;
  end if;

  select count(*)::int into v_count
  from public.log_reactions
  where log_id = p_log_id;

  return jsonb_build_object(
    'log_id', p_log_id,
    'reacted', v_reacted,
    'reaction_count', v_count
  );
end;
$$;

-- 7i. admin_get_dashboard
create or replace function public.admin_get_dashboard(
  p_passcode text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_expected text;
  v_students jsonb;
  v_clep_logs jsonb;
  v_login_logs jsonb;
  v_total_students int;
  v_completed_students int;
  v_total_cohort_hours numeric(10,2);
  v_logins_today int;
begin
  select value into v_expected
  from public.app_settings
  where key = 'admin_passcode';

  if v_expected is null or coalesce(p_passcode, '') <> v_expected then
    raise exception 'Invalid admin passcode.' using errcode = '28P01';
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', st.id,
        'full_name', st.full_name,
        'username', st.username,
        'completion_proof_url', st.completion_proof_url,
        'created_at', st.created_at,
        'total_minutes', st.total_minutes,
        'total_hours', st.total_hours,
        'log_count', st.log_count,
        'last_login', st.last_login
      )
      order by st.total_minutes desc, st.created_at asc
    ),
    '[]'::jsonb
  )
  into v_students
  from (
    select
      s.id,
      s.full_name,
      s.username,
      s.completion_proof_url,
      s.created_at,
      coalesce(agg.total_minutes, 0)::int as total_minutes,
      round(coalesce(agg.total_minutes, 0)::numeric / 60.0, 2) as total_hours,
      coalesce(agg.log_count, 0)::int as log_count,
      ll.last_login
    from public.students s
    left join (
      select
        student_id,
        sum(exact_minutes) as total_minutes,
        count(*) as log_count
      from public.clep_logs
      group by student_id
    ) agg on agg.student_id = s.id
    left join lateral (
      select jsonb_build_object(
        'logged_in_at_manila', l.logged_in_at_manila,
        'ip_address', l.ip_address,
        'location', l.location,
        'isp', l.isp,
        'device_model', l.device_model,
        'os_browser', l.os_browser
      ) as last_login
      from public.login_logs l
      where l.student_id = s.id
      order by l.created_at desc
      limit 1
    ) ll on true
  ) st;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', l.id,
        'student_id', l.student_id,
        'full_name', s.full_name,
        'username', s.username,
        'clep_date', l.clep_date,
        'time_in', l.time_in,
        'time_out', l.time_out,
        'exact_minutes', l.exact_minutes,
        'exact_hours', l.exact_hours,
        'place_name', l.place_name,
        'place_address', l.place_address,
        'activity', l.activity,
        'photo_url', l.photo_url,
        'logged_at_manila', l.logged_at_manila,
        'ip_address', l.ip_address,
        'location', l.location,
        'isp', l.isp,
        'device_model', l.device_model,
        'os_browser', l.os_browser,
        'user_agent', l.user_agent,
        'created_at', l.created_at
      )
      order by l.created_at desc
    ),
    '[]'::jsonb
  )
  into v_clep_logs
  from public.clep_logs l
  join public.students s on s.id = l.student_id;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', ll.id,
        'student_id', ll.student_id,
        'username', ll.username,
        'full_name', ll.full_name,
        'logged_in_at_manila', ll.logged_in_at_manila,
        'ip_address', ll.ip_address,
        'location', ll.location,
        'isp', ll.isp,
        'device_model', ll.device_model,
        'os_browser', ll.os_browser,
        'user_agent', ll.user_agent,
        'created_at', ll.created_at
      )
      order by ll.created_at desc
    ),
    '[]'::jsonb
  )
  into v_login_logs
  from public.login_logs ll;

  select count(*)::int into v_total_students from public.students;

  select count(*)::int into v_completed_students
  from (
    select student_id
    from public.clep_logs
    group by student_id
    having sum(exact_minutes) >= 3600
  ) completed;

  select round(coalesce(sum(exact_minutes), 0)::numeric / 60.0, 2)
  into v_total_cohort_hours
  from public.clep_logs;

  select count(*)::int into v_logins_today
  from public.login_logs
  where (created_at at time zone 'Asia/Manila')::date = (now() at time zone 'Asia/Manila')::date;

  return jsonb_build_object(
    'summary', jsonb_build_object(
      'total_students', v_total_students,
      'completed_students', v_completed_students,
      'total_cohort_hours', v_total_cohort_hours,
      'logins_today', v_logins_today
    ),
    'students', v_students,
    'clep_logs', v_clep_logs,
    'login_logs', v_login_logs
  );
end;
$$;

-- 7j. admin_reset_password
create or replace function public.admin_reset_password(
  p_passcode text,
  p_student_id uuid,
  p_new_password text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_expected text;
  v_student public.students%rowtype;
begin
  select value into v_expected
  from public.app_settings
  where key = 'admin_passcode';

  if v_expected is null or coalesce(p_passcode, '') <> v_expected then
    raise exception 'Invalid admin passcode.' using errcode = '28P01';
  end if;

  if char_length(coalesce(p_new_password, '')) < 6 then
    raise exception 'New password must be at least 6 characters.' using errcode = '22023';
  end if;

  update public.students
  set password_hash = extensions.crypt(p_new_password, extensions.gen_salt('bf', 10))
  where id = p_student_id
  returning * into v_student;

  if not found then
    raise exception 'Student not found.' using errcode = 'P0002';
  end if;

  return jsonb_build_object(
    'updated', true,
    'student_id', v_student.id,
    'username', v_student.username,
    'full_name', v_student.full_name
  );
end;
$$;

-- 7k. admin_delete_log
create or replace function public.admin_delete_log(
  p_passcode text,
  p_log_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_expected text;
  v_deleted int;
begin
  select value into v_expected
  from public.app_settings
  where key = 'admin_passcode';

  if v_expected is null or coalesce(p_passcode, '') <> v_expected then
    raise exception 'Invalid admin passcode.' using errcode = '28P01';
  end if;

  delete from public.clep_logs
  where id = p_log_id;

  get diagnostics v_deleted = row_count;
  if v_deleted = 0 then
    raise exception 'Log entry not found.' using errcode = 'P0002';
  end if;

  return jsonb_build_object('deleted', true, 'log_id', p_log_id);
end;
$$;

-- 7k-b. admin_delete_student (cascades logs, shifts, reactions, and login logs)
create or replace function public.admin_delete_student(
  p_passcode text,
  p_student_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_expected text;
  v_deleted int;
begin
  select value into v_expected
  from public.app_settings
  where key = 'admin_passcode';

  if v_expected is null or coalesce(p_passcode, '') <> v_expected then
    raise exception 'Invalid admin passcode.' using errcode = '28P01';
  end if;

  delete from public.students
  where id = p_student_id;

  get diagnostics v_deleted = row_count;
  if v_deleted = 0 then
    raise exception 'Student not found.' using errcode = 'P0002';
  end if;

  return jsonb_build_object('deleted', true, 'student_id', p_student_id);
end;
$$;

-- 7l. export_clep_logs_csv (for Cloudflare Pages =IMPORTDATA CSV endpoint)
create or replace function public.export_clep_logs_csv(
  p_token text
)
returns table (
  logged_at_manila text,
  student_name text,
  username text,
  clep_date date,
  time_in text,
  time_out text,
  exact_hours numeric(6,2),
  place_and_address text,
  activity text,
  photo_proof_url text,
  ip_address text,
  location text,
  cellphone_gadget text
)
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_expected text;
begin
  select value into v_expected
  from public.app_settings
  where key = 'sheet_export_token';

  if v_expected is null or coalesce(p_token, '') <> v_expected then
    raise exception 'Invalid export token.' using errcode = '28P01';
  end if;

  return query
  select
    l.logged_at_manila,
    s.full_name as student_name,
    s.username,
    l.clep_date,
    l.time_in,
    l.time_out,
    l.exact_hours,
    case
      when coalesce(l.place_address, '') <> '' then l.place_name || ' — ' || l.place_address
      else l.place_name
    end as place_and_address,
    l.activity,
    coalesce(l.photo_url, '') as photo_proof_url,
    coalesce(l.ip_address, '') as ip_address,
    coalesce(
      case
        when coalesce(l.location, '') <> '' and coalesce(l.isp, '') <> '' then l.location || ' (' || l.isp || ')'
        else coalesce(l.location, l.isp, '')
      end,
      ''
    ) as location,
    trim(
      coalesce(l.device_model, '') ||
      case
        when coalesce(l.device_model, '') <> '' and coalesce(l.os_browser, '') <> '' then ' · ' || l.os_browser
        else coalesce(l.os_browser, '')
      end
    ) as cellphone_gadget
  from public.clep_logs l
  join public.students s on s.id = l.student_id
  order by l.created_at desc;
end;
$$;

-- 8. Explicit Function Execution Grants
revoke all on function
  public.format_manila_now(),
  public.signup_student(text, text, text, jsonb),
  public.login_student(text, text, jsonb),
  public.get_student_portal_data(uuid),
  public.create_clep_log(uuid, date, text, text, int, numeric, text, text, text, text, jsonb),
  public.delete_own_clep_log(uuid, uuid),
  public.save_completion_proof(uuid, text),
  public.manage_planned_shift(text, uuid, uuid, date, text, text, text, text, text, text),
  public.toggle_log_reaction(uuid, uuid),
  public.admin_get_dashboard(text),
  public.admin_reset_password(text, uuid, text),
  public.admin_delete_log(text, uuid),
  public.admin_delete_student(text, uuid),
  public.export_clep_logs_csv(text)
from public;

grant execute on function
  public.signup_student(text, text, text, jsonb),
  public.login_student(text, text, jsonb),
  public.get_student_portal_data(uuid),
  public.create_clep_log(uuid, date, text, text, int, numeric, text, text, text, text, jsonb),
  public.delete_own_clep_log(uuid, uuid),
  public.save_completion_proof(uuid, text),
  public.manage_planned_shift(text, uuid, uuid, date, text, text, text, text, text, text),
  public.toggle_log_reaction(uuid, uuid),
  public.admin_get_dashboard(text),
  public.admin_reset_password(text, uuid, text),
  public.admin_delete_log(text, uuid),
  public.admin_delete_student(text, uuid),
  public.export_clep_logs_csv(text)
to anon, authenticated;

-- 9. Public Supabase Storage Buckets & Upload/Read Policies
-- (Storage upsert requires SELECT + INSERT + UPDATE)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'clep-photos',
    'clep-photos',
    true,
    10485760,
    array['image/jpeg', 'image/png', 'image/webp', 'image/heic']
  ),
  (
    'clep-completion-proofs',
    'clep-completion-proofs',
    true,
    15728640,
    array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
  )
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists clep_storage_public_read on storage.objects;
create policy clep_storage_public_read
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id in ('clep-photos', 'clep-completion-proofs'));

drop policy if exists clep_storage_public_insert on storage.objects;
create policy clep_storage_public_insert
  on storage.objects
  for insert
  to anon, authenticated
  with check (bucket_id in ('clep-photos', 'clep-completion-proofs'));

drop policy if exists clep_storage_public_update on storage.objects;
create policy clep_storage_public_update
  on storage.objects
  for update
  to anon, authenticated
  using (bucket_id in ('clep-photos', 'clep-completion-proofs'))
  with check (bucket_id in ('clep-photos', 'clep-completion-proofs'));
