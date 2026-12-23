-- Stop guessing of course join codes and attendance codes.
--
-- Both codes are short, so without a limit a script could try codes until one
-- works: joining courses it was never given, or checking in to classes it never
-- attended. Each wrong code is now recorded, and after 10 wrong codes in 10
-- minutes the account has to wait.
--
-- A wrong code returns NULL instead of raising an error, because an error would
-- roll back the record of the attempt. The app turns NULL into a clear message.

create table if not exists public.code_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('join', 'check_in')),
  attempted_at timestamptz not null default now()
);
create index if not exists code_attempts_user_idx on public.code_attempts (user_id, kind, attempted_at desc);

-- Internal only: no policies, so the API cannot read or write it.
alter table public.code_attempts enable row level security;
revoke all on public.code_attempts from anon, authenticated;

create or replace function public.code_attempts_exceeded(p_kind text)
returns boolean language sql stable security definer set search_path = public as $$
  select count(*) >= 10 from code_attempts
  where user_id = auth.uid() and kind = p_kind and attempted_at > now() - interval '10 minutes';
$$;

create or replace function public.record_code_attempt(p_kind text)
returns void language sql security definer set search_path = public as $$
  delete from code_attempts where user_id = auth.uid() and attempted_at < now() - interval '1 day';
  insert into code_attempts (user_id, kind) values (auth.uid(), p_kind);
$$;

revoke execute on function public.code_attempts_exceeded(text) from public, anon, authenticated;
revoke execute on function public.record_code_attempt(text) from public, anon, authenticated;

create or replace function public.join_course(p_code text)
returns public.courses
language plpgsql security definer set search_path = public as $$
declare
  c public.courses;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  if code_attempts_exceeded('join') then
    raise exception 'Too many wrong codes. Wait 10 minutes, then try again.';
  end if;
  select * into c from courses where join_code = upper(trim(p_code));
  if not found then
    perform record_code_attempt('join');
    return null;
  end if;
  insert into enrolments (course_id, student_id) values (c.id, auth.uid())
  on conflict do nothing;
  return c;
end;
$$;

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
  if code_attempts_exceeded('check_in') then
    raise exception 'Too many wrong codes. Wait 10 minutes, then try again.';
  end if;
  select * into w from attendance_windows
  where code = upper(trim(p_code)) and now() between opens_at and closes_at
  order by opens_at desc limit 1;
  if not found then
    perform record_code_attempt('check_in');
    return null;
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

-- The app's grants are unchanged (create or replace keeps them).
grant execute on function public.join_course(text) to authenticated;
grant execute on function public.check_in(text) to authenticated;
