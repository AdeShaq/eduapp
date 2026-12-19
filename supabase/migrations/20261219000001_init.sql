-- EduAPP core schema: profiles, courses, timetable, announcements, inbox,
-- assignments, attendance and exams, with row-level security throughout.

-- ---------------------------------------------------------------------------
-- Config
-- ---------------------------------------------------------------------------

create table public.app_config (
  key text primary key,
  value text not null
);

-- Leave empty to allow any email. Set to e.g. 'unilag.edu.ng' to restrict sign-ups.
insert into public.app_config (key, value) values ('allowed_email_domain', '');

alter table public.app_config enable row level security;

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------

create type public.user_role as enum ('student', 'lecturer', 'admin');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  role public.user_role not null default 'student',
  lecturer_approved boolean not null default false,
  department text,
  reminder_minutes integer not null default 15 check (reminder_minutes between 0 and 240),
  created_at timestamptz not null default now()
);

create table public.push_tokens (
  user_id uuid not null references public.profiles (id) on delete cascade,
  token text not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, token)
);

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
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    case when requested = 'lecturer' then 'lecturer'::public.user_role else 'student'::public.user_role end,
    new.raw_user_meta_data ->> 'department'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Role helpers (security definer so policies can call them without recursion)
-- ---------------------------------------------------------------------------

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.is_approved_lecturer()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from profiles
    where id = auth.uid() and role = 'lecturer' and lecturer_approved
  );
$$;

-- Stop users from promoting themselves; only admins change role/approval.
create or replace function public.guard_profile_update()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (new.role is distinct from old.role or new.lecturer_approved is distinct from old.lecturer_approved)
     and not public.is_admin()
     and current_setting('request.jwt.claim.role', true) is distinct from 'service_role'
     and auth.uid() is not null then
    raise exception 'Only an admin can change role or lecturer approval';
  end if;
  return new;
end;
$$;

create trigger profiles_guard
  before update on public.profiles
  for each row execute function public.guard_profile_update();

-- ---------------------------------------------------------------------------
-- Courses & enrolment
-- ---------------------------------------------------------------------------

create or replace function public.random_code(len integer)
returns text language sql volatile as $$
  -- No 0/O/1/I so codes read aloud in a lecture hall are unambiguous.
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '')
  from generate_series(1, len);
$$;

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  title text not null,
  semester text,
  color text not null default '#2F6F73',
  timezone text not null default 'UTC',
  lecturer_id uuid not null references public.profiles (id) on delete cascade,
  join_code text not null unique default public.random_code(6),
  created_at timestamptz not null default now()
);

create table public.enrolments (
  course_id uuid not null references public.courses (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (course_id, student_id)
);

create index enrolments_student_idx on public.enrolments (student_id);

create or replace function public.is_course_lecturer(c uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from courses where id = c and lecturer_id = auth.uid());
$$;

create or replace function public.is_enrolled(c uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from enrolments where course_id = c and student_id = auth.uid());
$$;

create or replace function public.can_view_course(c uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or public.is_course_lecturer(c) or public.is_enrolled(c);
$$;

create or replace function public.can_manage_course(c uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or public.is_course_lecturer(c);
$$;

create or replace function public.join_course(p_code text)
returns public.courses
language plpgsql security definer set search_path = public as $$
declare
  c public.courses;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  select * into c from courses where join_code = upper(trim(p_code));
  if not found then
    raise exception 'No course found for code %', upper(trim(p_code));
  end if;
  insert into enrolments (course_id, student_id) values (c.id, auth.uid())
  on conflict do nothing;
  return c;
end;
$$;

-- ---------------------------------------------------------------------------
-- Timetable: a series (weekly pattern) expands into concrete sessions.
-- Changes are made on sessions, so a single class can move without the rest.
-- ---------------------------------------------------------------------------

create type public.session_kind as enum ('lecture', 'tutorial', 'lab', 'seminar');
create type public.session_status as enum ('scheduled', 'cancelled', 'rescheduled');

create table public.class_series (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  kind public.session_kind not null default 'lecture',
  weekday smallint not null check (weekday between 1 and 7), -- ISO: 1 = Monday
  start_time time not null,
  end_time time not null,
  location text not null default '',
  starts_on date not null,
  ends_on date not null,
  timezone text not null default 'UTC',
  created_at timestamptz not null default now(),
  check (end_time > start_time),
  check (ends_on >= starts_on)
);

create table public.class_sessions (
  id uuid primary key default gen_random_uuid(),
  series_id uuid references public.class_series (id) on delete cascade,
  course_id uuid not null references public.courses (id) on delete cascade,
  kind public.session_kind not null default 'lecture',
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  location text not null default '',
  status public.session_status not null default 'scheduled',
  note text,
  original_starts_at timestamptz,
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

create index class_sessions_course_time_idx on public.class_sessions (course_id, starts_at);

create or replace function public.expand_series()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into class_sessions (series_id, course_id, kind, starts_at, ends_at, location)
  select new.id, new.course_id, new.kind,
         (d::date + new.start_time) at time zone new.timezone,
         (d::date + new.end_time) at time zone new.timezone,
         new.location
  from generate_series(new.starts_on, new.ends_on, interval '1 day') as d
  where extract(isodow from d) = new.weekday;
  return new;
end;
$$;

create trigger class_series_expand
  after insert on public.class_series
  for each row execute function public.expand_series();

-- ---------------------------------------------------------------------------
-- Announcements, assignments, exams
-- ---------------------------------------------------------------------------

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles (id),
  title text not null,
  body text not null default '',
  created_at timestamptz not null default now()
);

create table public.assignments (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  title text not null,
  description text not null default '',
  due_at timestamptz not null,
  created_by uuid not null default auth.uid() references public.profiles (id),
  created_at timestamptz not null default now()
);

create table public.exams (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  title text not null default 'Final exam',
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  venue text not null default '',
  instructions text not null default '',
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

create table public.exam_seats (
  exam_id uuid not null references public.exams (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  seat text not null,
  primary key (exam_id, student_id)
);

-- ---------------------------------------------------------------------------
-- Attendance: lecturer opens a short-lived code; students check in with it.
-- ---------------------------------------------------------------------------

create table public.attendance_windows (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.class_sessions (id) on delete cascade,
  code text not null default public.random_code(6),
  opens_at timestamptz not null default now(),
  closes_at timestamptz not null default now() + interval '10 minutes',
  created_by uuid not null default auth.uid() references public.profiles (id)
);

create index attendance_windows_code_idx on public.attendance_windows (code);

create table public.attendance (
  session_id uuid not null references public.class_sessions (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  checked_in_at timestamptz not null default now(),
  primary key (session_id, student_id)
);

create or replace function public.check_in(p_code text)
returns public.class_sessions
language plpgsql security definer set search_path = public as $$
declare
  w public.attendance_windows;
  s public.class_sessions;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  select * into w from attendance_windows
  where code = upper(trim(p_code)) and now() between opens_at and closes_at
  order by opens_at desc limit 1;
  if not found then
    raise exception 'That code is wrong or has expired';
  end if;
  select * into s from class_sessions where id = w.session_id;
  if not exists (select 1 from enrolments where course_id = s.course_id and student_id = auth.uid()) then
    raise exception 'You are not enrolled in this course';
  end if;
  insert into attendance (session_id, student_id) values (s.id, auth.uid())
  on conflict do nothing;
  return s;
end;
$$;

-- ---------------------------------------------------------------------------
-- Inbox notifications (fanned out by triggers; push is sent from these rows)
-- ---------------------------------------------------------------------------

create type public.notification_kind as enum ('class_changed', 'announcement', 'assignment', 'exam', 'system');

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind public.notification_kind not null,
  title text not null,
  body text not null default '',
  data jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index notifications_user_idx on public.notifications (user_id, created_at desc);

create or replace function public.notify_course(
  p_course uuid, p_kind public.notification_kind, p_title text, p_body text, p_data jsonb
) returns void language sql security definer set search_path = public as $$
  insert into notifications (user_id, kind, title, body, data)
  select e.student_id, p_kind, p_title, p_body, p_data
  from enrolments e where e.course_id = p_course;
$$;

create or replace function public.course_label(c uuid)
returns text language sql stable security definer set search_path = public as $$
  select code from courses where id = c;
$$;

create or replace function public.course_time(c uuid, t timestamptz)
returns text language sql stable security definer set search_path = public as $$
  select to_char(t at time zone coalesce((select timezone from courses where id = c), 'UTC'), 'Dy DD Mon, HH24:MI');
$$;

create or replace function public.on_session_changed()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  label text := public.course_label(new.course_id);
  when_txt text := public.course_time(new.course_id, new.starts_at);
  old_when text := public.course_time(new.course_id, old.starts_at);
  title text;
  body text;
begin
  new.updated_at := now();
  if new.starts_at <> old.starts_at then
    new.original_starts_at := coalesce(old.original_starts_at, old.starts_at);
    if new.status = 'scheduled' then
      new.status := 'rescheduled';
    end if;
  end if;
  if current_setting('eduapp.suppress_notify', true) = 'on' then
    return new;
  end if;

  if new.status = 'cancelled' and old.status <> 'cancelled' then
    title := label || ' cancelled';
    body := 'The class on ' || old_when || ' is cancelled.';
  elsif new.starts_at <> old.starts_at then
    title := label || ' moved';
    body := 'Now ' || when_txt || coalesce(' in ' || nullif(new.location, ''), '') || ' (was ' || old_when || ').';
  elsif new.location <> old.location then
    title := label || ' room change';
    body := when_txt || ' is now in ' || new.location || '.';
  elsif new.status <> 'cancelled' and old.status = 'cancelled' then
    title := label || ' back on';
    body := 'The class on ' || when_txt || ' is going ahead.';
  else
    return new;
  end if;

  if new.note is not null and new.note <> '' and new.note is distinct from old.note then
    body := body || ' ' || new.note;
  end if;

  perform public.notify_course(new.course_id, 'class_changed', title, body,
    jsonb_build_object('session_id', new.id, 'course_id', new.course_id));
  return new;
end;
$$;

create trigger class_sessions_changed
  before update on public.class_sessions
  for each row execute function public.on_session_changed();

-- Change every upcoming session in a series at once, sending one notification
-- instead of one per session.
create or replace function public.update_series(
  p_series uuid,
  p_location text default null,
  p_start_time time default null,
  p_end_time time default null,
  p_cancel boolean default false,
  p_note text default null
) returns integer
language plpgsql security definer set search_path = public as $$
declare
  ser public.class_series;
  n integer;
  label text;
  body text;
begin
  select * into ser from class_series where id = p_series;
  if not found or not public.can_manage_course(ser.course_id) then
    raise exception 'Not allowed';
  end if;
  label := public.course_label(ser.course_id);

  perform set_config('eduapp.suppress_notify', 'on', true);

  update class_sessions s set
    location = coalesce(p_location, s.location),
    starts_at = case when p_start_time is null then s.starts_at
      else ((s.starts_at at time zone ser.timezone)::date + p_start_time) at time zone ser.timezone end,
    ends_at = case when p_end_time is null then s.ends_at
      else ((s.starts_at at time zone ser.timezone)::date + p_end_time) at time zone ser.timezone end,
    status = case when p_cancel then 'cancelled'::session_status else s.status end,
    note = coalesce(p_note, s.note)
  where s.series_id = p_series and s.starts_at > now();
  get diagnostics n = row_count;

  update class_series set
    location = coalesce(p_location, location),
    start_time = coalesce(p_start_time, start_time),
    end_time = coalesce(p_end_time, end_time)
  where id = p_series;

  perform set_config('eduapp.suppress_notify', 'off', true);

  if n > 0 then
    body := case
      when p_cancel then 'All remaining ' || ser.kind || 's are cancelled.'
      else 'All remaining ' || ser.kind || 's have changed'
        || coalesce(': now in ' || p_location, '')
        || coalesce(case when p_start_time is not null then ' at ' || to_char(p_start_time, 'HH24:MI') end, '')
        || '.'
    end;
    if coalesce(p_note, '') <> '' then body := body || ' ' || p_note; end if;
    perform public.notify_course(ser.course_id, 'class_changed', label || ' timetable change', body,
      jsonb_build_object('course_id', ser.course_id, 'series_id', ser.id));
  end if;
  return n;
end;
$$;

create or replace function public.on_announcement()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.notify_course(new.course_id, 'announcement',
    public.course_label(new.course_id) || ': ' || new.title, left(new.body, 240),
    jsonb_build_object('announcement_id', new.id, 'course_id', new.course_id));
  return new;
end;
$$;

create trigger announcements_notify
  after insert on public.announcements
  for each row execute function public.on_announcement();

create or replace function public.on_assignment()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.notify_course(new.course_id, 'assignment',
    public.course_label(new.course_id) || ': ' || new.title,
    'Due ' || public.course_time(new.course_id, new.due_at),
    jsonb_build_object('assignment_id', new.id, 'course_id', new.course_id, 'due_at', new.due_at));
  return new;
end;
$$;

create trigger assignments_notify
  after insert on public.assignments
  for each row execute function public.on_assignment();

create or replace function public.on_exam()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.starts_at = old.starts_at and new.venue = old.venue then
    return new;
  end if;
  perform public.notify_course(new.course_id, 'exam',
    public.course_label(new.course_id) || ': ' || new.title || case when tg_op = 'UPDATE' then ' updated' else '' end,
    public.course_time(new.course_id, new.starts_at) || coalesce(' · ' || nullif(new.venue, ''), ''),
    jsonb_build_object('exam_id', new.id, 'course_id', new.course_id));
  return new;
end;
$$;

create trigger exams_notify
  after insert or update on public.exams
  for each row execute function public.on_exam();

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.push_tokens enable row level security;
alter table public.courses enable row level security;
alter table public.enrolments enable row level security;
alter table public.class_series enable row level security;
alter table public.class_sessions enable row level security;
alter table public.announcements enable row level security;
alter table public.assignments enable row level security;
alter table public.exams enable row level security;
alter table public.exam_seats enable row level security;
alter table public.attendance_windows enable row level security;
alter table public.attendance enable row level security;
alter table public.notifications enable row level security;

-- Profiles hold names and roles only (push tokens live in their own table).
create policy "profiles readable by signed-in users" on public.profiles
  for select to authenticated using (true);
create policy "update own profile" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "admins update any profile" on public.profiles
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "own push tokens" on public.push_tokens
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "view own courses" on public.courses
  -- lecturer_id check is inline so INSERT ... RETURNING can see the new row.
  for select to authenticated using (lecturer_id = auth.uid() or public.can_view_course(id));
create policy "approved lecturers create courses" on public.courses
  for insert to authenticated with check (lecturer_id = auth.uid() and public.is_approved_lecturer());
create policy "manage own courses" on public.courses
  for update to authenticated using (public.can_manage_course(id)) with check (public.can_manage_course(id));
create policy "delete own courses" on public.courses
  for delete to authenticated using (public.can_manage_course(id));

create policy "see own or taught enrolments" on public.enrolments
  for select to authenticated using (student_id = auth.uid() or public.can_manage_course(course_id));
create policy "leave a course" on public.enrolments
  for delete to authenticated using (student_id = auth.uid() or public.can_manage_course(course_id));

-- Same shape for every course-owned table: members read, lecturer/admin write.
do $$
declare t text;
begin
  foreach t in array array['class_series', 'class_sessions', 'announcements', 'assignments', 'exams'] loop
    execute format('create policy "members read" on public.%I for select to authenticated using (public.can_view_course(course_id))', t);
    execute format('create policy "lecturer inserts" on public.%I for insert to authenticated with check (public.can_manage_course(course_id))', t);
    execute format('create policy "lecturer updates" on public.%I for update to authenticated using (public.can_manage_course(course_id)) with check (public.can_manage_course(course_id))', t);
    execute format('create policy "lecturer deletes" on public.%I for delete to authenticated using (public.can_manage_course(course_id))', t);
  end loop;
end $$;

create policy "see own seat or manage" on public.exam_seats
  for select to authenticated using (
    student_id = auth.uid()
    or public.can_manage_course((select course_id from public.exams e where e.id = exam_id))
  );
create policy "lecturer assigns seats" on public.exam_seats
  for all to authenticated
  using (public.can_manage_course((select course_id from public.exams e where e.id = exam_id)))
  with check (public.can_manage_course((select course_id from public.exams e where e.id = exam_id)));

create policy "lecturer manages attendance windows" on public.attendance_windows
  for all to authenticated
  using (public.can_manage_course((select course_id from public.class_sessions s where s.id = session_id)))
  with check (public.can_manage_course((select course_id from public.class_sessions s where s.id = session_id)));

create policy "see own attendance or manage" on public.attendance
  for select to authenticated using (
    student_id = auth.uid()
    or public.can_manage_course((select course_id from public.class_sessions s where s.id = session_id))
  );

create policy "own inbox" on public.notifications
  for select to authenticated using (user_id = auth.uid());
create policy "mark own read" on public.notifications
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "clear own inbox" on public.notifications
  for delete to authenticated using (user_id = auth.uid());

grant execute on function public.join_course(text) to authenticated;
grant execute on function public.check_in(text) to authenticated;
grant execute on function public.update_series(uuid, text, time, time, boolean, text) to authenticated;
