-- Closes gaps found by checking the whole app from every side:
--   * classes can carry a link, for classes held online;
--   * adding a class, moving a deadline, editing an exam, or removing any of
--     them now tells students, as every other change already did;
--   * a class added by mistake can be taken off the timetable;
--   * attendance can be read as a register for the whole course, and corrected;
--   * admins hear about new lecturers and see who they are, and lecturers hear
--     when they are approved;
--   * anyone can delete their own account, which Google Play requires.
--
-- App versions from before this keep working: every column and argument added
-- here is optional.

-- ---------------------------------------------------------------------------
-- Student number: a register needs it to tell two people with one name apart.
-- Seen by the same people who can see the profile: you, your lecturers, admins.
-- ---------------------------------------------------------------------------

alter table public.profiles
  add column student_number text,
  add constraint profiles_student_number_size check (length(student_number) <= 40);
grant update (student_number) on public.profiles to authenticated;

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

  insert into public.profiles (id, full_name, role, department, student_number)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120),
    case when requested = 'lecturer' then 'lecturer'::public.user_role else 'student'::public.user_role end,
    left(new.raw_user_meta_data ->> 'department', 120),
    left(new.raw_user_meta_data ->> 'student_number', 40)
  );
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Online classes. Only https, so a link can never run code on a phone.
-- ---------------------------------------------------------------------------

alter table public.class_series
  add column link text,
  add constraint class_series_link check (link ~ '^https://[^[:space:]]+$' and length(link) <= 500);
alter table public.class_sessions
  add column link text,
  add constraint class_sessions_link check (link ~ '^https://[^[:space:]]+$' and length(link) <= 500);
grant insert (link) on public.class_series to authenticated;
grant update (link) on public.class_sessions to authenticated;

create or replace function public.expand_series()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into class_sessions (series_id, course_id, kind, starts_at, ends_at, location, link)
  select new.id, new.course_id, new.kind,
         (d::date + new.start_time) at time zone new.timezone,
         (d::date + new.end_time) at time zone new.timezone,
         new.location, new.link
  from generate_series(new.starts_on, new.ends_on, interval '1 day') as d
  where extract(isodow from d) = new.weekday;
  return new;
end;
$$;

create or replace function public.on_session_changed()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  label text := public.course_label(new.course_id);
  when_txt text := public.course_time(new.course_id, new.starts_at);
  old_when text := public.course_time(new.course_id, old.starts_at);
  has_note boolean := coalesce(new.note, '') <> '' and new.note is distinct from old.note;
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
  -- Restoring a class that had been moved: it is on again, at the moved time.
  if new.status = 'scheduled' and old.status = 'cancelled' and new.original_starts_at <> new.starts_at then
    new.status := 'rescheduled';
  end if;
  if current_setting('eduapp.suppress_notify', true) = 'on' then
    return new;
  end if;

  if new.status = 'cancelled' and old.status <> 'cancelled' then
    title := label || ' cancelled';
    body := 'The class on ' || old_when || ' is cancelled.';
  elsif new.status = 'cancelled' then
    -- Still cancelled: a new time or room is not news, but a message is.
    if not has_note then return new; end if;
    title := label || ' (cancelled class)';
    body := old_when || ':';
  elsif old.status = 'cancelled' then
    title := label || ' back on';
    body := 'The class on ' || when_txt || ' is going ahead.';
  elsif new.starts_at <> old.starts_at then
    title := label || ' moved';
    body := 'Now ' || when_txt || coalesce(' in ' || nullif(new.location, ''), '') || ' (was ' || old_when || ').';
  elsif new.location <> old.location and (new.location <> '' or new.link is null) then
    title := label || ' room change';
    body := when_txt || ' is now in ' || coalesce(nullif(new.location, ''), 'a room to be confirmed')
      || case when new.ends_at <> old.ends_at
           then ' and ends at ' || right(public.course_time(new.course_id, new.ends_at), 5) else '' end || '.';
  elsif new.ends_at <> old.ends_at then
    title := label || ' time change';
    body := when_txt || ' now ends at ' || right(public.course_time(new.course_id, new.ends_at), 5) || '.';
  elsif new.link is distinct from old.link or new.location <> old.location then
    title := label || case when new.link is null then ' no longer online' when old.link is null then ' is online' else ' online link' end;
    body := when_txt || case when new.link is null then coalesce(' is in ' || nullif(new.location, ''), ' is no longer online') else ' is online' end || '.';
  elsif has_note then
    title := label || ' message';
    body := when_txt || ':';
  else
    return new;
  end if;

  -- Written out in full, so versions of the app without the Join button show it too.
  if new.status <> 'cancelled' and new.link is distinct from old.link and new.link is not null then
    body := body || ' Join at ' || new.link;
  end if;
  if has_note then
    body := body || ' ' || new.note;
  end if;

  perform public.notify_course(new.course_id, 'class_changed', title, body,
    jsonb_build_object('session_id', new.id, 'course_id', new.course_id));
  return new;
end;
$$;

-- Replaced rather than added beside the old one: with two versions the API can't
-- tell which one a call without p_link means.
drop function public.update_series(uuid, text, time, time, boolean, text);

-- p_link: null leaves it alone, '' takes it off.
create function public.update_series(
  p_series uuid,
  p_location text default null,
  p_start_time time default null,
  p_end_time time default null,
  p_cancel boolean default false,
  p_note text default null,
  p_link text default null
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
    link = case when p_link is null then s.link else nullif(p_link, '') end,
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
    link = case when p_link is null then link else nullif(p_link, '') end,
    start_time = coalesce(p_start_time, start_time),
    end_time = coalesce(p_end_time, end_time)
  where id = p_series;

  perform set_config('eduapp.suppress_notify', 'off', true);

  if n > 0 then
    body := case
      when p_cancel then 'All remaining ' || ser.kind || 's are cancelled.'
      when p_location is null and p_start_time is null and p_end_time is null and p_link is null
        then 'About all remaining ' || ser.kind || 's:'
      else 'All remaining ' || ser.kind || 's have changed'
        || coalesce(': now in ' || nullif(p_location, ''), '')
        || coalesce(case when p_start_time is not null then ' at ' || to_char(p_start_time, 'HH24:MI') end, '')
        || '.'
        || coalesce(case when p_link = '' then ' They are no longer online.' else ' Join at ' || p_link end, '')
    end;
    if coalesce(p_note, '') <> '' then body := body || ' ' || p_note; end if;
    perform public.notify_course(ser.course_id, 'class_changed', label || ' timetable change', body,
      jsonb_build_object('course_id', ser.course_id, 'series_id', ser.id));
  end if;
  return n;
end;
$$;

-- ---------------------------------------------------------------------------
-- A class added after students have joined used to appear without a word.
-- Named to run after class_series_expand.
-- ---------------------------------------------------------------------------

create function public.on_series_added()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  once boolean := new.starts_on = new.ends_on;
  place text := coalesce(' in ' || nullif(new.location, ''), '') || case when new.link is null then '' else ', online' end;
begin
  if not exists (select 1 from class_sessions where series_id = new.id and starts_at > now()) then
    return new;
  end if;
  perform public.notify_course(new.course_id, 'class_changed',
    public.course_label(new.course_id) || case when once then ' extra class' else ' new class' end,
    case when once then to_char(new.starts_on, 'Dy DD Mon') || ', '
         else 'Every ' || to_char(date '2024-01-01' + (new.weekday - 1), 'FMDay') || ' from ' || to_char(new.starts_on, 'DD Mon') || ', ' end
      || to_char(new.start_time, 'HH24:MI') || ' to ' || to_char(new.end_time, 'HH24:MI') || place || '.',
    jsonb_build_object('course_id', new.course_id, 'series_id', new.id));
  return new;
end;
$$;

create trigger class_series_notify
  after insert on public.class_series
  for each row execute function public.on_series_added();

-- Takes a class added by mistake off the timetable. Classes already held stay,
-- with their attendance.
create function public.remove_series(p_series uuid)
returns integer
language plpgsql security definer set search_path = public as $$
declare
  ser public.class_series;
  n integer;
  told integer;
begin
  select * into ser from class_series where id = p_series;
  if not found or not public.can_manage_course(ser.course_id) then
    raise exception 'Not allowed';
  end if;

  select count(*) into told from class_sessions
  where series_id = p_series and starts_at > now() and status <> 'cancelled';
  delete from class_sessions s
  where s.series_id = p_series and s.starts_at > now()
    and not exists (select 1 from attendance a where a.session_id = s.id);
  get diagnostics n = row_count;

  if exists (select 1 from class_sessions where series_id = p_series) then
    update class_series set ends_on = greatest(starts_on, least(ends_on, current_date - 1)) where id = p_series;
  else
    delete from class_series where id = p_series;
  end if;

  if told > 0 then
    perform public.notify_course(ser.course_id, 'class_changed',
      public.course_label(ser.course_id) || ' class removed',
      'The ' || to_char(date '2024-01-01' + (ser.weekday - 1), 'FMDay') || ' ' || ser.kind || ' at '
        || to_char(ser.start_time, 'HH24:MI') || ' is off the timetable.',
      jsonb_build_object('course_id', ser.course_id));
  end if;
  return n;
end;
$$;

-- ---------------------------------------------------------------------------
-- Deadlines, exams and whole courses: say so when they change or go.
-- When a course is deleted its own message covers everything in it, and
-- course_label() finds nothing by then, which is what the checks look for.
-- ---------------------------------------------------------------------------

create or replace function public.on_assignment()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  a public.assignments := case when tg_op = 'DELETE' then old else new end;
  label text := public.course_label(a.course_id);
  due text := public.course_time(a.course_id, a.due_at);
  title text := label || ': ' || a.title;
  body text := 'Due ' || due;
begin
  if label is null then return null; end if;
  if tg_op = 'DELETE' then
    if old.due_at < now() then return null; end if;
    title := title || ' removed';
    body := 'You no longer need to hand this in.';
  elsif tg_op = 'UPDATE' then
    if new.due_at <> old.due_at then
      title := title || ', new deadline';
      body := 'Now due ' || due || ' (was ' || public.course_time(a.course_id, old.due_at) || ').';
    elsif new.title <> old.title or new.description <> old.description then
      title := title || ' updated';
      body := 'The details changed. ' || body;
    else
      return null;
    end if;
  end if;
  perform public.notify_course(a.course_id, 'assignment', title, body,
    jsonb_build_object('assignment_id', a.id, 'course_id', a.course_id, 'due_at', a.due_at));
  return null;
end;
$$;

drop trigger assignments_notify on public.assignments;
create trigger assignments_notify
  after insert or update or delete on public.assignments
  for each row execute function public.on_assignment();

create or replace function public.on_exam()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  e public.exams := case when tg_op = 'DELETE' then old else new end;
  label text := public.course_label(e.course_id);
  title text := label || ': ' || e.title;
  body text := public.course_time(e.course_id, e.starts_at) || coalesce(' · ' || nullif(e.venue, ''), '');
begin
  if label is null then return null; end if;
  if tg_op = 'DELETE' then
    if old.starts_at < now() then return null; end if;
    title := title || ' removed';
    body := 'It was on ' || public.course_time(e.course_id, e.starts_at) || ' and is off the exam timetable.';
  elsif tg_op = 'UPDATE' then
    if (new.title, new.starts_at, new.ends_at, new.venue, new.instructions)
       = (old.title, old.starts_at, old.ends_at, old.venue, old.instructions) then
      return null;
    end if;
    title := title || ' updated';
    if new.starts_at <> old.starts_at then
      body := body || ' (was ' || public.course_time(e.course_id, old.starts_at) || ')';
    end if;
  end if;
  perform public.notify_course(e.course_id, 'exam', title, body,
    jsonb_build_object('exam_id', e.id, 'course_id', e.course_id));
  return null;
end;
$$;

drop trigger exams_notify on public.exams;
create trigger exams_notify
  after insert or update or delete on public.exams
  for each row execute function public.on_exam();

create function public.on_course_deleted()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from class_sessions where course_id = old.id and starts_at > now() and status <> 'cancelled')
     or exists (select 1 from exams where course_id = old.id and starts_at > now()) then
    perform public.notify_course(old.id, 'class_changed', old.code || ' closed',
      old.title || ' was removed, so its classes, deadlines and exams are off your timetable.', '{}'::jsonb);
  end if;
  return old;
end;
$$;

create trigger courses_deleted
  before delete on public.courses
  for each row execute function public.on_course_deleted();

-- ---------------------------------------------------------------------------
-- The attendance register. Whoever runs the course sees everyone; a student
-- sees their own line. A class counts once someone was marked present in it.
-- One JSON value, because the API cuts long lists of rows short.
-- ---------------------------------------------------------------------------

create function public.course_register(p_course uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  manages boolean := public.can_manage_course(p_course);
begin
  if not manages and not public.is_enrolled(p_course) then
    raise exception 'Not allowed';
  end if;
  return (
    with present as (
      select a.session_id, a.student_id from attendance a
      join class_sessions s on s.id = a.session_id
      where s.course_id = p_course and s.status <> 'cancelled'
    )
    select jsonb_build_object(
      'held', (select count(distinct session_id) from present),
      'students', coalesce(jsonb_agg(jsonb_build_object(
        'id', p.id, 'name', p.full_name, 'number', p.student_number,
        'attended', (select count(*) from present where student_id = p.id)
      ) order by p.full_name, p.id), '[]'::jsonb))
    from enrolments e join profiles p on p.id = e.student_id
    where e.course_id = p_course and (manages or p.id = auth.uid())
  );
end;
$$;

-- For a student whose phone is dead, or one checked in by a friend.
create function public.mark_attendance(p_session uuid, p_student uuid, p_present boolean)
returns void language plpgsql security definer set search_path = public as $$
declare
  s public.class_sessions;
begin
  select * into s from class_sessions where id = p_session;
  if not found or not public.can_manage_course(s.course_id) then
    raise exception 'Not allowed';
  end if;
  if not p_present then
    delete from attendance where session_id = p_session and student_id = p_student;
    return;
  end if;
  if not exists (select 1 from enrolments where course_id = s.course_id and student_id = p_student) then
    raise exception 'That student is not in this course';
  end if;
  insert into attendance (session_id, student_id) values (p_session, p_student) on conflict do nothing;
end;
$$;

-- ---------------------------------------------------------------------------
-- Approvals. A name alone can be made up, so admins also see the email address.
-- ---------------------------------------------------------------------------

create function public.list_lecturers()
returns table (id uuid, full_name text, department text, email text, lecturer_approved boolean, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Not allowed';
  end if;
  return query
    select p.id, p.full_name, p.department, u.email::text, p.lecturer_approved, p.created_at
    from profiles p join auth.users u on u.id = p.id
    where p.role = 'lecturer'
    order by p.created_at;
end;
$$;

create function public.on_lecturer_account()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into notifications (user_id, kind, title, body, data)
    select a.id, 'system', 'A teaching account is waiting for approval',
      concat_ws(', ', coalesce(nullif(new.full_name, ''), 'Unnamed'), nullif(new.department, '')),
      '{"screen": "admin"}'::jsonb
    from profiles a where a.role = 'admin';
  else
    insert into notifications (user_id, kind, title, body)
    values (new.id, 'system', 'Your account is approved', 'You can create courses now. Start in the Courses tab.');
  end if;
  return null;
end;
$$;

create trigger profiles_lecturer_waiting
  after insert on public.profiles
  for each row when (new.role = 'lecturer' and not new.lecturer_approved)
  execute function public.on_lecturer_account();
create trigger profiles_lecturer_approved
  after update on public.profiles
  for each row when (new.role = 'lecturer' and new.lecturer_approved and not old.lecturer_approved)
  execute function public.on_lecturer_account();

-- ---------------------------------------------------------------------------
-- Deleting your own account, and everything held about you. Only within 10
-- minutes of typing the password, so a phone left unlocked is not enough.
-- `amr` is Supabase's signed record of how and when the session signed in.
-- ---------------------------------------------------------------------------

create function public.delete_account()
returns void language plpgsql security definer set search_path = public as $$
declare
  claims jsonb := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  if not exists (
    select 1 from jsonb_array_elements(coalesce(claims -> 'amr', '[]'::jsonb)) as m
    where m ->> 'method' = 'password'
      and to_timestamp((m ->> 'timestamp')::double precision) > now() - interval '10 minutes'
  ) then
    raise exception 'Type your password again to delete your account.';
  end if;
  if public.is_admin() then
    raise exception 'Admin accounts can’t be deleted in the app.';
  end if;
  -- Deleting a lecturer deletes their courses, for every student in them.
  if exists (select 1 from courses where lecturer_id = auth.uid()) then
    raise exception 'You still have courses. Delete them first, so your students are told.';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

-- ---------------------------------------------------------------------------
-- Functions start closed (20261223000006). These are the ones the app calls.
-- ---------------------------------------------------------------------------

revoke execute on function
  public.update_series(uuid, text, time, time, boolean, text, text), public.remove_series(uuid),
  public.course_register(uuid), public.mark_attendance(uuid, uuid, boolean), public.list_lecturers(),
  public.delete_account(), public.on_series_added(), public.on_course_deleted(), public.on_lecturer_account()
  from public, anon, authenticated;
grant execute on function
  public.update_series(uuid, text, time, time, boolean, text, text), public.remove_series(uuid),
  public.course_register(uuid), public.mark_attendance(uuid, uuid, boolean), public.list_lecturers(),
  public.delete_account()
  to authenticated;
