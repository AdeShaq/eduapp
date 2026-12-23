-- Tightens what a signed-in user can reach through the API. Row-level security
-- already decided which rows; this adds who may see whose profile, which columns
-- may be written, and limits on size. The app needs no change for any of it.

-- ---------------------------------------------------------------------------
-- Profiles: anyone with an account could list every user's name, role and
-- department. Now you see your own, people you share a course with (students see
-- their lecturer, lecturers see their students), and everyone if you are admin.
-- The subqueries run under the caller's own row-level security, so "a course I
-- can see" and "an enrolment I can see" keep one definition each.
-- ---------------------------------------------------------------------------

drop policy "profiles readable by signed-in users" on public.profiles;
create policy "read own and course profiles" on public.profiles
  for select to authenticated using (
    id = (select auth.uid())
    or (select public.is_admin())
    or exists (select 1 from public.courses c where c.lecturer_id = profiles.id)
    or exists (select 1 from public.enrolments e where e.student_id = profiles.id)
    or exists (select 1 from public.attendance a where a.student_id = profiles.id)
  );

create index if not exists courses_lecturer_idx on public.courses (lecturer_id);
create index if not exists attendance_student_idx on public.attendance (student_id);

-- ---------------------------------------------------------------------------
-- Withdrawing a lecturer's approval now takes away control of their courses,
-- not only the right to create new ones. They can still read them.
-- ---------------------------------------------------------------------------

create or replace function public.can_manage_course(c uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or (public.is_approved_lecturer() and public.is_course_lecturer(c));
$$;

-- ---------------------------------------------------------------------------
-- Table privileges: only what the app uses. Signed-out visitors get nothing.
-- Column lists stop a caller from setting fields the server owns: who wrote an
-- announcement, a course's owner or join code, an attendance code, or the text
-- of a notification.
-- ---------------------------------------------------------------------------

revoke all on all tables in schema public from anon;
revoke all on public.app_config from authenticated;
revoke truncate, references, trigger on all tables in schema public from authenticated;

revoke insert, update, delete on public.profiles from authenticated;
grant update (full_name, department, reminder_minutes, role, lecturer_approved) on public.profiles to authenticated;

revoke insert, update on public.courses from authenticated;
grant insert (code, title, semester, color, timezone, lecturer_id) on public.courses to authenticated;
grant update (code, title, semester, color, timezone) on public.courses to authenticated;

revoke insert, update on public.enrolments from authenticated;

revoke insert, update on public.class_series from authenticated;
grant insert (course_id, kind, weekday, start_time, end_time, location, starts_on, ends_on, timezone)
  on public.class_series to authenticated;

revoke insert, update on public.class_sessions from authenticated;
grant update (starts_at, ends_at, location, status, note) on public.class_sessions to authenticated;

revoke insert, update on public.announcements from authenticated;
grant insert (course_id, title, body) on public.announcements to authenticated;
grant update (title, body) on public.announcements to authenticated;

revoke insert, update on public.assignments from authenticated;
grant insert (course_id, title, description, due_at) on public.assignments to authenticated;
grant update (title, description, due_at) on public.assignments to authenticated;

revoke insert, update on public.exams from authenticated;
grant insert (course_id, title, starts_at, ends_at, venue, instructions) on public.exams to authenticated;
grant update (title, starts_at, ends_at, venue, instructions) on public.exams to authenticated;

revoke insert, update on public.attendance_windows from authenticated;
grant insert (session_id, opens_at, closes_at) on public.attendance_windows to authenticated;
grant update (closes_at) on public.attendance_windows to authenticated;

revoke insert, update, delete on public.attendance from authenticated;

revoke insert, update on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;

-- New tables and functions start closed; each migration grants what it needs.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from anon, authenticated;
alter default privileges revoke execute on functions from public;

-- ---------------------------------------------------------------------------
-- One phone, one account: a push token belongs to whoever signed in last, so a
-- shared or handed-down phone never shows the previous person's alerts.
-- ---------------------------------------------------------------------------

create or replace function public.claim_push_token()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from push_tokens where token = new.token and user_id <> new.user_id;
  return new;
end;
$$;
revoke execute on function public.claim_push_token() from public, anon, authenticated;

create trigger push_tokens_claim
  after insert or update on public.push_tokens
  for each row execute function public.claim_push_token();

create index if not exists push_tokens_token_idx on public.push_tokens (token);

alter table public.push_tokens add constraint push_token_format
  check (token ~ '^Expo(nent)?PushToken\[[^\]]{1,200}\]$');

-- ---------------------------------------------------------------------------
-- Codes from a cryptographic source instead of random(), whose output can be
-- predicted. 256 divides evenly by 32, so every character is equally likely.
-- ---------------------------------------------------------------------------

create or replace function public.random_code(len integer)
returns text language sql volatile set search_path = public as $$
  -- No 0/O/1/I so codes read aloud in a lecture hall are unambiguous.
  select string_agg(
    substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + get_byte(uuid_send(gen_random_uuid()), i % 6) % 32, 1), '')
  from generate_series(1, len) as i;
$$;

-- ---------------------------------------------------------------------------
-- Size limits, so one account cannot fill the database or flood phones.
-- ---------------------------------------------------------------------------

alter table public.profiles
  add constraint profiles_text_size check (length(full_name) <= 120 and length(department) <= 120);
alter table public.courses
  add constraint courses_text_size check (
    length(code) between 1 and 20 and length(title) between 1 and 200 and length(semester) <= 80
    and length(color) <= 20 and length(timezone) <= 64);
alter table public.class_series
  add constraint class_series_size check (length(location) <= 200 and ends_on - starts_on <= 400);
alter table public.class_sessions
  add constraint class_sessions_text_size check (length(location) <= 200 and length(note) <= 1000);
alter table public.announcements
  add constraint announcements_text_size check (length(title) between 1 and 200 and length(body) <= 5000);
alter table public.assignments
  add constraint assignments_text_size check (length(title) between 1 and 200 and length(description) <= 5000);
alter table public.exams
  add constraint exams_text_size check (
    length(title) between 1 and 200 and length(venue) <= 200 and length(instructions) <= 5000);

-- Sign-up details come from the client, so trim them to fit rather than fail.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  allowed text;
  requested text := coalesce(new.raw_user_meta_data ->> 'role', 'student');
begin
  select value into allowed from public.app_config where key = 'allowed_email_domain';
  if coalesce(allowed, '') <> '' and lower(split_part(new.email, '@', 2)) <> lower(allowed) then
    raise exception 'Sign-up is limited to @% email addresses', allowed;
  end if;

  insert into public.profiles (id, full_name, role, department)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120),
    case when requested = 'lecturer' then 'lecturer'::public.user_role else 'student'::public.user_role end,
    left(new.raw_user_meta_data ->> 'department', 120)
  );
  return new;
end;
$$;
