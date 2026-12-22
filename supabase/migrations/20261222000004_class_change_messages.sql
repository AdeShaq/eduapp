-- Fixes to what students are told when a class changes, found by running the app:
--   * a message sent without any other change never reached the inbox;
--   * a change of end time alone was silent;
--   * editing a cancelled class announced it as "moved", as if it were on;
--   * restoring a class that had been moved lost its "Moved" status.
-- Also lets admins create courses, which the app already offers them.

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
  elsif new.location <> old.location then
    title := label || ' room change';
    body := when_txt || ' is now in ' || coalesce(nullif(new.location, ''), 'a room to be confirmed')
      || case when new.ends_at <> old.ends_at
           then ' and ends at ' || right(public.course_time(new.course_id, new.ends_at), 5) else '' end || '.';
  elsif new.ends_at <> old.ends_at then
    title := label || ' time change';
    body := when_txt || ' now ends at ' || right(public.course_time(new.course_id, new.ends_at), 5) || '.';
  elsif has_note then
    title := label || ' message';
    body := when_txt || ':';
  else
    return new;
  end if;

  if has_note then
    body := body || ' ' || new.note;
  end if;

  perform public.notify_course(new.course_id, 'class_changed', title, body,
    jsonb_build_object('session_id', new.id, 'course_id', new.course_id));
  return new;
end;
$$;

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
      when p_location is null and p_start_time is null and p_end_time is null then 'About all remaining ' || ser.kind || 's:'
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

drop policy "approved lecturers create courses" on public.courses;
create policy "approved lecturers and admins create courses" on public.courses
  for insert to authenticated
  with check (lecturer_id = auth.uid() and (public.is_approved_lecturer() or public.is_admin()));
