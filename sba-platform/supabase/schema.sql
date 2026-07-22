-- ============================================================================
-- School-Based Assessment platform — database schema
-- Paste this whole file into Supabase Dashboard → SQL Editor → New query → Run
-- ============================================================================

-- ---------- SCHOOLS ----------
create table if not exists schools (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  address text default '',
  motto text default '',
  crest_url text,
  school_code text unique not null,
  academic_year text default '2025/2026',
  current_term text default 'Term 1',
  vacation_date date,
  next_term_date date,
  class_subjects jsonb not null default '{}'::jsonb,
  grade_bands jsonb not null default '[]'::jsonb,
  created_at timestamptz default now()
);

-- ---------- PROFILES (one row per logged-in user: admin or teacher) ----------
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  school_id uuid references schools(id) on delete cascade,
  role text not null check (role in ('admin', 'teacher')),
  full_name text default '',
  email text default '',
  active boolean not null default true,
  created_at timestamptz default now()
);

-- ---------- TEACHER ↔ CLASS ASSIGNMENTS ----------
create table if not exists teacher_classes (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references profiles(id) on delete cascade,
  school_id uuid not null references schools(id) on delete cascade,
  class_id text not null,
  unique (teacher_id, class_id)
);

-- ---------- STUDENTS ----------
create table if not exists students (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id) on delete cascade,
  class_id text not null,
  name text not null,
  gender text default 'M',
  dob date,
  admission_no text default '',
  photo_url text,
  created_at timestamptz default now()
);

-- ---------- SCORE RECORDS (one row per student, per year, per term) ----------
create table if not exists score_records (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id) on delete cascade,
  student_id uuid not null references students(id) on delete cascade,
  academic_year text not null,
  term text not null,
  subjects jsonb not null default '{}'::jsonb,
  attendance jsonb not null default '{}'::jsonb,
  conduct jsonb not null default '{}'::jsonb,
  remarks jsonb not null default '{}'::jsonb,
  promoted_to text default '',
  updated_at timestamptz default now(),
  unique (student_id, academic_year, term)
);

-- ============================================================================
-- Helper functions (security definer = they bypass RLS internally, which is
-- what lets us safely look up "my school / my role" without recursive policy
-- checks on the profiles table itself)
-- ============================================================================

create or replace function my_school_id()
returns uuid language sql stable security definer set search_path = public as $$
  select school_id from profiles where id = auth.uid() and active = true
$$;

create or replace function my_role()
returns text language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid() and active = true
$$;

create or replace function teaches_class(cid text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from teacher_classes
    where teacher_id = auth.uid() and class_id = cid
  )
$$;

create or replace function teaches_student(sid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from students s
    join teacher_classes tc on tc.class_id = s.class_id and tc.school_id = s.school_id
    where s.id = sid and tc.teacher_id = auth.uid()
  )
$$;

-- ============================================================================
-- Row Level Security
-- ============================================================================

alter table schools enable row level security;
alter table profiles enable row level security;
alter table teacher_classes enable row level security;
alter table students enable row level security;
alter table score_records enable row level security;

-- SCHOOLS: any signed-in user can read school directory info (needed so a
-- teacher can look up a school by its join code, and so a new admin can
-- check a code isn't already taken). Only that school's admin can update it.
create policy "schools_select_authenticated" on schools
  for select using (auth.uid() is not null);

create policy "schools_insert_authenticated" on schools
  for insert with check (auth.uid() is not null);

create policy "schools_update_own_admin" on schools
  for update using (id = my_school_id() and my_role() = 'admin');

-- PROFILES
create policy "profiles_select_self_or_colleagues" on profiles
  for select using (id = auth.uid() or school_id = my_school_id());

create policy "profiles_insert_self" on profiles
  for insert with check (id = auth.uid());

create policy "profiles_update_self_or_admin" on profiles
  for update using (id = auth.uid() or (school_id = my_school_id() and my_role() = 'admin'));

-- TEACHER_CLASSES
create policy "teacher_classes_select" on teacher_classes
  for select using (school_id = my_school_id());

create policy "teacher_classes_admin_write" on teacher_classes
  for insert with check (school_id = my_school_id() and my_role() = 'admin');

create policy "teacher_classes_admin_delete" on teacher_classes
  for delete using (school_id = my_school_id() and my_role() = 'admin');

-- STUDENTS
create policy "students_select" on students
  for select using (school_id = my_school_id());

create policy "students_insert" on students
  for insert with check (
    school_id = my_school_id()
    and (my_role() = 'admin' or teaches_class(class_id))
  );

create policy "students_update" on students
  for update using (
    school_id = my_school_id()
    and (my_role() = 'admin' or teaches_class(class_id))
  );

create policy "students_delete" on students
  for delete using (school_id = my_school_id() and my_role() = 'admin');

-- SCORE_RECORDS
create policy "score_records_select" on score_records
  for select using (school_id = my_school_id());

create policy "score_records_insert" on score_records
  for insert with check (
    school_id = my_school_id()
    and (my_role() = 'admin' or teaches_student(student_id))
  );

create policy "score_records_update" on score_records
  for update using (
    school_id = my_school_id()
    and (my_role() = 'admin' or teaches_student(student_id))
  );

create policy "score_records_delete" on score_records
  for delete using (school_id = my_school_id() and my_role() = 'admin');

-- ============================================================================
-- Storage buckets: run these lines, then also create the buckets in
-- Dashboard → Storage (see README) before running the policy statements.
-- ============================================================================

create policy "crest_public_read" on storage.objects
  for select using (bucket_id = 'crests');

create policy "crest_admin_write" on storage.objects
  for insert with check (
    bucket_id = 'crests'
    and (storage.foldername(name))[1] = my_school_id()::text
    and my_role() = 'admin'
  );

create policy "crest_admin_update" on storage.objects
  for update using (
    bucket_id = 'crests'
    and (storage.foldername(name))[1] = my_school_id()::text
    and my_role() = 'admin'
  );

create policy "photo_public_read" on storage.objects
  for select using (bucket_id = 'learner-photos');

create policy "photo_school_write" on storage.objects
  for insert with check (
    bucket_id = 'learner-photos'
    and (storage.foldername(name))[1] = my_school_id()::text
  );

create policy "photo_school_update" on storage.objects
  for update using (
    bucket_id = 'learner-photos'
    and (storage.foldername(name))[1] = my_school_id()::text
  );
