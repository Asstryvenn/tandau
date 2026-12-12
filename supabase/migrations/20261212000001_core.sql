-- Tandau core schema.
-- Rule: no personal data of minors. A student session stores only place, language,
-- grade band, interest tags, a baseline answer and an optional nickname.

create type opp_kind as enum ('job_shadow', 'micro_task', 'excursion', 'mentor_call', 'volunteer');
create type verify_status as enum ('pending', 'verified', 'blocked');
create type booking_status as enum (
  'requested', 'time_proposed', 'confirmed', 'declined', 'cancelled', 'completed', 'no_show'
);
create type geo_level as enum ('city', 'region', 'country');

-- Places --------------------------------------------------------------------
create table places (
  id text primary key check (id ~ '^[a-z0-9-]{2,40}$'),
  name_ru text not null,
  name_kk text not null,
  region_ru text not null,
  region_kk text not null,
  lat double precision,
  lng double precision,
  is_active boolean not null default false,      -- the product's own place(s)
  is_comparison boolean not null default false,  -- big cities, only for the calculator
  created_at timestamptz not null default now()
);

-- Organizations, mentors, opportunities -------------------------------------
create table orgs (
  id uuid primary key default gen_random_uuid(),
  place_id text not null references places (id),
  name text not null check (char_length(name) between 2 and 120),
  kind text not null check (kind in ('business', 'school', 'college', 'university', 'clinic', 'ngo', 'government', 'other')),
  description_ru text check (char_length(description_ru) <= 1000),
  description_kk text check (char_length(description_kk) <= 1000),
  address_text text check (char_length(address_text) <= 200),
  lat double precision,
  lng double precision,
  tags text[] not null default '{}',
  accepts_teens boolean not null default true,
  safe_formats opp_kind[] not null default '{}',
  host_first_name text check (char_length(host_first_name) <= 40),
  contact_channel text check (contact_channel in ('phone', 'telegram', 'whatsapp', 'email', 'site')),
  contact_value text check (char_length(contact_value) <= 120),
  complaint_channel text check (char_length(complaint_channel) <= 200),
  verified_status verify_status not null default 'pending',
  verified_by text,
  verified_at timestamptz,
  verification_note text check (char_length(verification_note) <= 500),
  telegram_chat_id bigint,
  source text not null check (char_length(source) between 2 and 200),
  source_note text check (char_length(source_note) <= 500),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index orgs_place_status_idx on orgs (place_id, verified_status);

create table mentors (
  id uuid primary key default gen_random_uuid(),
  place_id text not null references places (id),
  first_name text not null check (char_length(first_name) between 1 and 40),
  profession_ru text not null check (char_length(profession_ru) <= 120),
  profession_kk text check (char_length(profession_kk) <= 120),
  path text not null check (path in ('returned', 'left', 'stayed')),
  city_now text check (char_length(city_now) <= 80),
  story_ru text check (char_length(story_ru) <= 1000),
  story_kk text check (char_length(story_kk) <= 1000),
  contact_after_confirm text check (char_length(contact_after_confirm) <= 120),
  tags text[] not null default '{}',
  consent_at timestamptz not null,
  moderation verify_status not null default 'pending',
  source text not null check (char_length(source) between 2 and 200),
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);
create index mentors_place_idx on mentors (place_id, moderation);

create table opportunities (
  id uuid primary key default gen_random_uuid(),
  place_id text not null references places (id),
  org_id uuid references orgs (id) on delete cascade,
  mentor_id uuid references mentors (id) on delete cascade,
  kind opp_kind not null,
  title_ru text not null check (char_length(title_ru) between 3 and 140),
  title_kk text check (char_length(title_kk) <= 140),
  description_ru text check (char_length(description_ru) <= 2000),
  description_kk text check (char_length(description_kk) <= 2000),
  task_brief text check (char_length(task_brief) <= 2000),
  tags text[] not null default '{}',
  starts_at timestamptz,
  duration_minutes int not null check (duration_minutes between 15 and 1200),
  capacity int not null check (capacity between 1 and 50),
  location_text text check (char_length(location_text) <= 200),
  group_format text not null check (group_format in ('group', 'public_place', 'online', 'phone')),
  min_age int not null default 14 check (min_age between 14 and 18),
  status text not null default 'published' check (status in ('draft', 'published', 'closed')),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  -- exactly one host: an organization or a mentor
  check ((org_id is not null) <> (mentor_id is not null))
);
create index opportunities_place_idx on opportunities (place_id, status, starts_at);

-- Data with sources (honest mode) -------------------------------------------
create table career_paths (
  id uuid primary key default gen_random_uuid(),
  place_id text not null references places (id),
  title_ru text not null,
  title_kk text,
  tags text[] not null default '{}',
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

create table career_steps (
  id uuid primary key default gen_random_uuid(),
  path_id uuid not null references career_paths (id) on delete cascade,
  year int not null check (year in (1, 3, 5)),
  role_ru text not null,
  role_kk text,
  salary_min int check (salary_min >= 0),
  salary_max int check (salary_max >= 0),
  vacancies int check (vacancies >= 0),
  source text not null,
  source_url text,
  as_of date not null,
  geo_level geo_level not null,
  is_demo boolean not null default false,
  check (salary_min is null or salary_max is null or salary_min <= salary_max),
  unique (path_id, year)
);

create table cost_items (
  id uuid primary key default gen_random_uuid(),
  place_id text not null references places (id),
  item text not null check (item in ('rent_1room', 'food', 'transport')),
  amount_min int not null check (amount_min >= 0),
  amount_max int not null check (amount_max >= 0),
  source text not null,
  source_url text,
  as_of date not null,
  geo_level geo_level not null,
  is_demo boolean not null default false,
  check (amount_min <= amount_max)
);

create table facts (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  value_text text not null,
  measure_ru text not null,
  measure_kk text not null,
  geo_ru text not null,
  geo_kk text not null,
  period text not null,
  source_name text not null,
  source_url text not null,
  source_type text not null,
  caveat_ru text,
  caveat_kk text,
  place_id text references places (id),
  sort int not null default 0,
  is_published boolean not null default true,
  is_demo boolean not null default false
);

-- "Conditions of my return" catalog ------------------------------------------
create table conditions (
  id text primary key,
  rule text not null check (rule in ('field', 'salary', 'opportunities', 'mentor', 'study', 'cost', 'self_check')),
  title_ru text not null,
  title_kk text not null,
  hint_ru text,
  hint_kk text,
  icon text not null default 'spark',
  sort int not null default 0
);

create table condition_tags (
  condition_id text not null references conditions (id) on delete cascade,
  tag text not null,
  primary key (condition_id, tag)
);

-- Anonymous student sessions (no personal data) -------------------------------
create table student_sessions (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  recovery_hash text not null unique,
  place_id text not null references places (id),
  lang text not null check (lang in ('kk', 'ru')),
  grade_band text not null check (grade_band in ('9', '10', '11')),
  interests text[] not null check (cardinality(interests) between 1 and 5),
  baseline_contacts int not null check (baseline_contacts between 0 and 3),
  nickname text check (char_length(nickname) <= 24),
  tracking_consent boolean not null default false,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '180 days'
);

create table student_conditions (
  session_id uuid not null references student_sessions (id) on delete cascade,
  condition_id text not null references conditions (id),
  importance int not null check (importance between 1 and 3),
  param int check (param >= 0),
  primary key (session_id, condition_id)
);

-- Bookings, parent consent, feedback, complaints ------------------------------
create table bookings (
  id uuid primary key default gen_random_uuid(),
  opportunity_id uuid not null references opportunities (id) on delete cascade,
  session_id uuid not null references student_sessions (id) on delete cascade,
  status booking_status not null default 'requested',
  idempotency_key uuid not null unique,
  nickname text check (char_length(nickname) <= 24),
  answer_text text check (char_length(answer_text) <= 2000),
  proposed_at timestamptz,
  parent_token_hash text unique,
  parent_token_expires_at timestamptz,
  parent_ack_at timestamptz,
  org_completed_at timestamptz,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index bookings_one_active_per_student
  on bookings (opportunity_id, session_id)
  where status in ('requested', 'time_proposed', 'confirmed');
create index bookings_session_idx on bookings (session_id);

create table feedback (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references bookings (id) on delete cascade,
  author text not null check (author in ('student', 'org')),
  learned text check (char_length(learned) <= 500),
  liked text check (char_length(liked) <= 500),
  barrier text check (char_length(barrier) <= 500),
  rating int check (rating between 1 and 5),
  would_invite_again boolean,
  created_at timestamptz not null default now(),
  unique (booking_id, author)
);

create table complaints (
  id uuid primary key default gen_random_uuid(),
  target_type text not null check (target_type in ('org', 'opportunity', 'mentor')),
  target_id uuid not null,
  reason text not null check (reason in ('unsafe', 'inappropriate', 'fake', 'other')),
  text text check (char_length(text) <= 1000),
  session_id uuid references student_sessions (id) on delete set null,
  status text not null default 'new' check (status in ('new', 'reviewed', 'actioned')),
  created_at timestamptz not null default now()
);

-- Employer access and Telegram -------------------------------------------------
create table org_access_tokens (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs (id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  created_by text not null,
  created_at timestamptz not null default now()
);

create table telegram_links (
  code text primary key,
  org_id uuid not null references orgs (id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table telegram_updates (
  update_id bigint primary key,
  processed_at timestamptz not null default now()
);

-- Surveys and metrics ---------------------------------------------------------
create table survey_responses (
  id uuid primary key default gen_random_uuid(),
  survey_key text not null,
  place_id text not null references places (id),
  age_band text not null check (age_band in ('14-15', '16-17', '18+')),
  answers jsonb not null,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

create table metric_events (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references student_sessions (id) on delete cascade,
  kind text not null check (kind in ('stay_intent_before', 'stay_intent_after', 'careers_named')),
  value int not null,
  created_at timestamptz not null default now()
);

-- Evidence log for the team (CustDev and usability tests). No respondent names.
create table interviews (
  id uuid primary key default gen_random_uuid(),
  held_on date not null,
  segment text not null check (segment in ('student', 'parent', 'employer', 'teacher', 'akimat', 'other')),
  who text not null check (char_length(who) <= 120),
  method text not null check (method in ('in_person', 'call', 'chat')),
  quote text not null check (char_length(quote) <= 2000),
  insight text check (char_length(insight) <= 1000),
  product_change text check (char_length(product_change) <= 1000),
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

create table hypotheses (
  id uuid primary key default gen_random_uuid(),
  statement text not null check (char_length(statement) <= 500),
  asked_whom text check (char_length(asked_whom) <= 300),
  learned text check (char_length(learned) <= 1000),
  status text not null default 'open' check (status in ('open', 'confirmed', 'refuted', 'unclear')),
  product_change text check (char_length(product_change) <= 1000),
  sort int not null default 0,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table usability_sessions (
  id uuid primary key default gen_random_uuid(),
  label text not null check (char_length(label) <= 20),
  age int check (age between 10 and 99),
  role text not null check (char_length(role) <= 80),
  round int not null default 1 check (round in (1, 2)),
  device text check (char_length(device) <= 80),
  notes text check (char_length(notes) <= 2000),
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

create table usability_results (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references usability_sessions (id) on delete cascade,
  task_key text not null,
  outcome text not null check (outcome in ('yes', 'hint', 'no')),
  seconds int not null check (seconds >= 0),
  obstacles text check (char_length(obstacles) <= 1000),
  created_at timestamptz not null default now(),
  unique (session_id, task_key)
);

create table sus_responses (
  session_id uuid primary key references usability_sessions (id) on delete cascade,
  answers int[] not null check (cardinality(answers) = 10),
  score numeric(5, 1) not null check (score between 0 and 100),
  created_at timestamptz not null default now()
);

-- Infrastructure ------------------------------------------------------------
create table rate_limits (
  key text not null,
  window_start timestamptz not null,
  count int not null default 0,
  primary key (key, window_start)
);

create table audit_log (
  id bigint generated always as identity primary key,
  actor text not null,
  action text not null,
  target text,
  meta jsonb,
  created_at timestamptz not null default now()
);

-- Security: Row Level Security on every table, nothing granted to public roles.
-- The app talks to the database only from the server. Even a leaked public
-- Supabase key reads nothing.
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
  end loop;
end $$;

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke all on functions from anon, authenticated;

-- Places (real geography, not demo data) ---------------------------------------
insert into places (id, name_ru, name_kk, region_ru, region_kk, lat, lng, is_active, is_comparison) values
  ('temirtau', 'Темиртау', 'Теміртау', 'Карагандинская область', 'Қарағанды облысы', 50.0549, 72.9646, true, false),
  ('astana', 'Астана', 'Астана', 'город республиканского значения', 'республикалық маңызы бар қала', 51.1694, 71.4491, false, true),
  ('almaty', 'Алматы', 'Алматы', 'город республиканского значения', 'республикалық маңызы бар қала', 43.2389, 76.8897, false, true);
