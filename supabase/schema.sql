-- ============================================================================
-- Swiggy MysteryTable — Complete Supabase PostgreSQL Schema, RLS & RPCs
-- Covers Phases 0–9 (student_profiles, squad_rooms, squad_members,
-- mystery_matches, mcp_trace_logs) with zero-spoiler RLS enforcement.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. Core Tables
-- ----------------------------------------------------------------------------

create table if not exists public.student_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  display_name text not null,
  college_domain text not null,
  campus_id text not null default 'blr-koramangala',
  is_verified boolean not null default false,
  monthly_rerolls_remaining integer not null default 1 check (monthly_rerolls_remaining >= 0),
  dinecash_balance_inr integer not null default 0 check (dinecash_balance_inr >= 0),
  reroll_month_key text not null default to_char(timezone('utc', now()), 'YYYY-MM'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.squad_rooms (
  id uuid primary key default gen_random_uuid(),
  room_code text not null unique,
  host_id uuid not null references public.student_profiles(id) on delete cascade,
  campus_id text not null default 'blr-koramangala',
  campus_lat double precision not null,
  campus_lng double precision not null,
  squad_size integer not null check (squad_size between 2 and 8),
  budget_tier_inr integer not null check (budget_tier_inr in (199, 299, 399)),
  vibe_tag text not null check (
    vibe_tag in (
      'Chill Aesthetic Cafe',
      'Boardgame & Coffee Spot',
      'Rooftop Hangout'
    )
  ),
  slot_time timestamptz not null,
  hold_expires_at timestamptz,
  excluded_venue_ids text[] not null default '{}',
  status text not null default 'LOBBY_OPEN' check (
    status in (
      'LOBBY_OPEN',
      'YIELD_MATCHED',
      'PAYMENT_HOLD',
      'MYSTERY_LOCKED',
      'UNVEILED_T45',
      'CHECKED_IN',
      'CANCELLED_DINECASH'
    )
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.squad_members (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.squad_rooms(id) on delete cascade,
  user_id uuid not null references public.student_profiles(id) on delete cascade,
  dietary_pref text not null default 'VEG' check (dietary_pref in ('VEG', 'NON_VEG')),
  vibe_vote text check (
    vibe_vote is null or vibe_vote in (
      'Chill Aesthetic Cafe',
      'Boardgame & Coffee Spot',
      'Rooftop Hangout'
    )
  ),
  payment_status text not null default 'PENDING' check (payment_status in ('PENDING', 'PAID', 'REFUNDED')),
  paid_amount_inr integer not null default 0 check (paid_amount_inr >= 0),
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  unique (room_id, user_id)
);

-- Strictly locked to FastAPI service role (no client SELECT policy).
create table if not exists public.mystery_matches (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null unique references public.squad_rooms(id) on delete cascade,
  mystery_token text not null unique,
  matched_venue_id text not null,
  encrypted_venue_payload text not null,
  public_clues jsonb not null,
  blurred_zone jsonb not null,
  qr_signature text,
  reveal_at timestamptz not null,
  scenes_event_payload jsonb,
  is_revealed boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.mcp_trace_logs (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.squad_rooms(id) on delete cascade,
  mcp_server text not null check (mcp_server in ('swiggy-dineout', 'swiggy-scenes')),
  tool_name text not null,
  request_payload jsonb not null,
  response_payload jsonb not null,
  latency_ms integer not null check (latency_ms >= 0),
  is_cached_replay boolean not null default false,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 2. Indexes
-- ----------------------------------------------------------------------------

create index if not exists idx_squad_rooms_code on public.squad_rooms(room_code);
create index if not exists idx_squad_rooms_host on public.squad_rooms(host_id);
create index if not exists idx_squad_members_room on public.squad_members(room_id);
create index if not exists idx_squad_members_user on public.squad_members(user_id);
create index if not exists idx_mystery_matches_token on public.mystery_matches(mystery_token);
create index if not exists idx_mcp_trace_room_created on public.mcp_trace_logs(room_id, created_at asc);

-- ----------------------------------------------------------------------------
-- 3. Trigger Functions (updated_at & Auto-Provision Student Profile)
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

create or replace function public.protect_sensitive_profile_columns()
returns trigger
language plpgsql
as $$
begin
  -- current_user is the role PostgREST switched to for this request.
  if current_user in ('anon', 'authenticated') then
    new.is_verified := old.is_verified;
    new.monthly_rerolls_remaining := old.monthly_rerolls_remaining;
    new.dinecash_balance_inr := old.dinecash_balance_inr;
    new.reroll_month_key := old.reroll_month_key;
    new.college_domain := old.college_domain;
    new.email := old.email;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_student_profile_cols on public.student_profiles;
create trigger trg_protect_student_profile_cols
  before update on public.student_profiles
  for each row execute function public.protect_sensitive_profile_columns();

drop trigger if exists trg_student_profiles_updated_at on public.student_profiles;
create trigger trg_student_profiles_updated_at
  before update on public.student_profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_squad_rooms_updated_at on public.squad_rooms;
create trigger trg_squad_rooms_updated_at
  before update on public.squad_rooms
  for each row execute function public.set_updated_at();

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text;
  v_domain text;
  v_display_name text;
  v_is_verified boolean;
begin
  v_email := lower(coalesce(new.email, ''));
  v_domain := split_part(v_email, '@', 2);

  v_is_verified := (
    v_domain ~* '(\.edu|\.ac\.in|\.edu\.in)$'
    or v_domain in ('campus.ac.in', 'christuniversity.in', 'iiitb.ac.in', 'bits-pilani.ac.in')
  );

  v_display_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
    initcap(regexp_replace(split_part(v_email, '@', 1), '[._-]+', ' ', 'g'))
  );

  insert into public.student_profiles (
    id,
    email,
    display_name,
    college_domain,
    campus_id,
    is_verified,
    monthly_rerolls_remaining,
    dinecash_balance_inr,
    reroll_month_key
  )
  values (
    new.id,
    v_email,
    v_display_name,
    v_domain,
    coalesce(nullif(new.raw_user_meta_data ->> 'campus_id', ''), 'blr-koramangala'),
    v_is_verified,
    1,
    0,
    to_char(timezone('utc', now()), 'YYYY-MM')
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- ----------------------------------------------------------------------------
-- 4. RLS Helper Functions (Prevent Self-Referential Policy Recursion)
-- ----------------------------------------------------------------------------

create or replace function public.is_squad_member(p_room_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.squad_members
    where room_id = p_room_id
      and user_id = p_user_id
  );
$$;

create or replace function public.shares_squad_room(p_target_user_id uuid, p_viewer_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.squad_members m1
    join public.squad_members m2 on m1.room_id = m2.room_id
    where m1.user_id = p_target_user_id
      and m2.user_id = p_viewer_id
  );
$$;

-- ----------------------------------------------------------------------------
-- 5. Row-Level Security (RLS) Policies
-- ----------------------------------------------------------------------------

alter table public.student_profiles enable row level security;
alter table public.squad_rooms enable row level security;
alter table public.squad_members enable row level security;
alter table public.mystery_matches enable row level security;
alter table public.mcp_trace_logs enable row level security;

-- student_profiles: own profile + squadmates' display info
drop policy if exists "profiles_read_own_or_squadmate" on public.student_profiles;
create policy "profiles_read_own_or_squadmate" on public.student_profiles
  for select
  to authenticated
  using (
    auth.uid() = id
    or public.shares_squad_room(id, auth.uid())
  );

drop policy if exists "profiles_update_own" on public.student_profiles;
create policy "profiles_update_own" on public.student_profiles
  for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- squad_rooms: readable only by host or joined members
drop policy if exists "rooms_read_member_or_host" on public.squad_rooms;
create policy "rooms_read_member_or_host" on public.squad_rooms
  for select
  to authenticated
  using (
    host_id = auth.uid()
    or public.is_squad_member(id, auth.uid())
  );

-- squad_members: readable by room members; self-vote updates allowed while LOBBY_OPEN
drop policy if exists "members_read_room_roster" on public.squad_members;
create policy "members_read_room_roster" on public.squad_members
  for select
  to authenticated
  using (
    user_id = auth.uid()
    or public.is_squad_member(room_id, auth.uid())
  );

drop policy if exists "members_update_own_votes" on public.squad_members;
create policy "members_update_own_votes" on public.squad_members
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1
      from public.squad_rooms r
      where r.id = squad_members.room_id
        and r.status = 'LOBBY_OPEN'
    )
  );

-- mystery_matches & mcp_trace_logs: deliberately NO client policies.
-- FastAPI accesses both exclusively via SUPABASE_SERVICE_ROLE_KEY.

-- ----------------------------------------------------------------------------
-- 6. RPC Functions for Safe Room Creation & Joining (Phase 2)
-- ----------------------------------------------------------------------------

create or replace function public.create_squad_room(
  p_campus_id text,
  p_campus_lat double precision,
  p_campus_lng double precision,
  p_squad_size integer,
  p_budget_tier_inr integer,
  p_vibe_tag text,
  p_slot_time timestamptz,
  p_dietary_pref text default 'VEG'
)
returns public.squad_rooms
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_is_verified boolean;
  v_room_code text;
  v_chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_room public.squad_rooms;
  v_attempt integer := 0;
begin
  if v_user_id is null then
    raise exception 'UNAUTHENTICATED';
  end if;

  select is_verified into v_is_verified
  from public.student_profiles
  where id = v_user_id;

  if coalesce(v_is_verified, false) is false then
    raise exception 'STUDENT_NOT_VERIFIED';
  end if;

  loop
    v_attempt := v_attempt + 1;
    v_room_code := 'MYST-'
      || substr(v_chars, 1 + floor(random() * length(v_chars))::int, 1)
      || substr(v_chars, 1 + floor(random() * length(v_chars))::int, 1)
      || substr(v_chars, 1 + floor(random() * length(v_chars))::int, 1)
      || substr(v_chars, 1 + floor(random() * length(v_chars))::int, 1);

    exit when not exists (select 1 from public.squad_rooms where room_code = v_room_code);
    if v_attempt > 20 then
      raise exception 'ROOM_CODE_GENERATION_FAILED';
    end if;
  end loop;

  insert into public.squad_rooms (
    room_code,
    host_id,
    campus_id,
    campus_lat,
    campus_lng,
    squad_size,
    budget_tier_inr,
    vibe_tag,
    slot_time,
    status
  )
  values (
    v_room_code,
    v_user_id,
    p_campus_id,
    p_campus_lat,
    p_campus_lng,
    p_squad_size,
    p_budget_tier_inr,
    p_vibe_tag,
    p_slot_time,
    'LOBBY_OPEN'
  )
  returning * into v_room;

  insert into public.squad_members (
    room_id,
    user_id,
    dietary_pref,
    vibe_vote
  )
  values (
    v_room.id,
    v_user_id,
    upper(trim(coalesce(p_dietary_pref, 'VEG'))),
    p_vibe_tag
  );

  return v_room;
end;
$$;

create or replace function public.join_squad_room(
  p_room_code text,
  p_dietary_pref text default 'VEG'
)
returns public.squad_rooms
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_is_verified boolean;
  v_room public.squad_rooms;
  v_member_count integer;
begin
  if v_user_id is null then
    raise exception 'UNAUTHENTICATED';
  end if;

  select is_verified into v_is_verified
  from public.student_profiles
  where id = v_user_id;

  if coalesce(v_is_verified, false) is false then
    raise exception 'STUDENT_NOT_VERIFIED';
  end if;

  select * into v_room
  from public.squad_rooms
  where room_code = upper(trim(p_room_code))
  for update;

  if v_room.id is null then
    raise exception 'ROOM_NOT_FOUND';
  end if;

  if exists (
    select 1 from public.squad_members
    where room_id = v_room.id and user_id = v_user_id
  ) then
    return v_room;
  end if;

  if v_room.status <> 'LOBBY_OPEN' then
    raise exception 'ROOM_ALREADY_LOCKED';
  end if;

  select count(*) into v_member_count
  from public.squad_members
  where room_id = v_room.id;

  if v_member_count >= v_room.squad_size then
    raise exception 'ROOM_FULL';
  end if;

  insert into public.squad_members (
    room_id,
    user_id,
    dietary_pref,
    vibe_vote
  )
  values (
    v_room.id,
    v_user_id,
    upper(trim(coalesce(p_dietary_pref, 'VEG'))),
    v_room.vibe_tag
  );

  return v_room;
end;
$$;

revoke all on function public.create_squad_room(text, double precision, double precision, integer, integer, text, timestamptz, text) from public;
grant execute on function public.create_squad_room(text, double precision, double precision, integer, integer, text, timestamptz, text) to authenticated;

revoke all on function public.join_squad_room(text, text) from public;
grant execute on function public.join_squad_room(text, text) to authenticated;

-- ----------------------------------------------------------------------------
-- 7. Supabase Realtime Publication (Idempotent)
-- ----------------------------------------------------------------------------

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'squad_rooms'
  ) then
    alter publication supabase_realtime add table public.squad_rooms;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'squad_members'
  ) then
    alter publication supabase_realtime add table public.squad_members;
  end if;
end;
$$;

-- ----------------------------------------------------------------------------
-- 8. Explicit Schema & Table Privileges (Required when auto-grants are off)
-- ----------------------------------------------------------------------------

grant usage on schema public to anon, authenticated, service_role;

-- Service role (FastAPI backend): full privileges across all tables/sequences
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
grant all privileges on all routines in schema public to service_role;

-- Authenticated students: least-privilege table grants (enforced by RLS).
-- RLS limits which rows can be updated, not which columns, so UPDATE is granted
-- per column. Payment, balance, re-roll and verification fields are written only
-- by the backend (service role). The revoke also strips Supabase's default grants.
revoke insert, update, delete on public.student_profiles, public.squad_rooms, public.squad_members
  from anon, authenticated;
grant select on public.student_profiles to authenticated;
grant update (display_name, campus_id) on public.student_profiles to authenticated;
grant select on public.squad_rooms to authenticated;
grant select on public.squad_members to authenticated;
grant update (dietary_pref, vibe_vote) on public.squad_members to authenticated;

-- Zero table grants on sealed tables for browser roles
revoke all on public.mystery_matches from anon, authenticated;
revoke all on public.mcp_trace_logs from anon, authenticated;
