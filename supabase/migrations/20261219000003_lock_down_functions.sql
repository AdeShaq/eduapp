-- Supabase grants EXECUTE on new functions to anon and authenticated, which
-- exposes every function at /rest/v1/rpc/<name>. Most of ours are internal:
-- notify_course() in particular would let any caller send notifications (and
-- push alerts) to a course's students. Revoke everything, then grant back
-- only what the app calls or what policies and column defaults need.

revoke execute on all functions in schema public from public, anon, authenticated;

-- Called by the app.
grant execute on function public.join_course(text) to authenticated;
grant execute on function public.check_in(text) to authenticated;
grant execute on function public.update_series(uuid, text, time, time, boolean, text) to authenticated;

-- Called from RLS policies, which run as the signed-in user. They only answer
-- yes/no about the caller's own access.
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_approved_lecturer() to authenticated;
grant execute on function public.is_course_lecturer(uuid) to authenticated;
grant execute on function public.is_enrolled(uuid) to authenticated;
grant execute on function public.can_view_course(uuid) to authenticated;
grant execute on function public.can_manage_course(uuid) to authenticated;

-- Column default for courses.join_code and attendance_windows.code.
grant execute on function public.random_code(integer) to authenticated;
alter function public.random_code(integer) set search_path = public;

-- Trigger functions and the internal helpers (notify_course, course_label,
-- course_time) need no grant: triggers don't check EXECUTE, and the helpers
-- are only called from SECURITY DEFINER functions.
