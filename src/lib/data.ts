import { invalidate } from './cache';
import { deviceTimezone } from './dates';
import { supabase } from './supabase';
import type {
  Announcement,
  Assignment,
  AttendanceWindow,
  ClassSeries,
  ClassSession,
  Course,
  Exam,
  InboxItem,
  LecturerAccount,
  Profile,
  Register,
  SessionKind,
  SessionStatus,
} from './types';

type Result = { data: unknown; error: unknown };

async function must<T>(q: PromiseLike<Result>): Promise<T> {
  const { data, error } = await q;
  if (error) throw error;
  return data as T;
}

/** Runs a write, then tells every open screen to refetch. */
async function write<T>(q: PromiseLike<Result>): Promise<T> {
  const out = await must<T>(q);
  invalidate();
  return out;
}

const SESSION_COLS = '*, course:courses(code, title, color, lecturer_id)';

// ---- Reads -----------------------------------------------------------------

export const listCourses = () =>
  must<Course[]>(
    supabase.from('courses').select('*, lecturer:profiles!courses_lecturer_id_fkey(full_name)').order('code'),
  );

export const getCourse = (id: string) =>
  must<Course>(
    supabase
      .from('courses')
      .select('*, lecturer:profiles!courses_lecturer_id_fkey(full_name)')
      .eq('id', id)
      .single(),
  );

export const sessionsBetween = (from: Date, to: Date, courseId?: string) => {
  let q = supabase
    .from('class_sessions')
    .select(SESSION_COLS)
    .gte('starts_at', from.toISOString())
    .lt('starts_at', to.toISOString())
    .order('starts_at');
  if (courseId) q = q.eq('course_id', courseId);
  return must<ClassSession[]>(q);
};

export const getSession = (id: string) =>
  must<ClassSession>(supabase.from('class_sessions').select(SESSION_COLS).eq('id', id).single());

export const listSeries = (courseId: string) =>
  must<ClassSeries[]>(
    supabase.from('class_series').select('*').eq('course_id', courseId).order('weekday').order('start_time'),
  );

export const nextInSeries = async (seriesId: string) => {
  const rows = await must<{ id: string }[]>(
    supabase
      .from('class_sessions')
      .select('id')
      .eq('series_id', seriesId)
      .neq('status', 'cancelled')
      .gt('starts_at', new Date().toISOString())
      .order('starts_at')
      .limit(1),
  );
  return rows[0] ?? null;
};

export const listAnnouncements = (courseId: string) =>
  must<Announcement[]>(
    supabase.from('announcements').select('*').eq('course_id', courseId).order('created_at', { ascending: false }).limit(20),
  );

export const upcomingAssignments = (courseId?: string) => {
  let q = supabase
    .from('assignments')
    .select('*, course:courses(code, color)')
    .gte('due_at', new Date(Date.now() - 24 * 3600e3).toISOString())
    .order('due_at');
  if (courseId) q = q.eq('course_id', courseId);
  return must<Assignment[]>(q);
};

export const upcomingExams = (courseId?: string) => {
  let q = supabase
    .from('exams')
    .select('*, course:courses(code, title, color)')
    .gte('ends_at', new Date().toISOString())
    .order('starts_at');
  if (courseId) q = q.eq('course_id', courseId);
  return must<Exam[]>(q);
};

export const enrolmentCount = async (courseId: string) => {
  const { count, error } = await supabase
    .from('enrolments')
    .select('*', { count: 'exact', head: true })
    .eq('course_id', courseId);
  if (error) throw error;
  return count ?? 0;
};

export const listInbox = () =>
  must<InboxItem[]>(supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(100));

export const unreadCount = async () => {
  const { count, error } = await supabase
    .from('notifications')
    .select('*', { count: 'exact', head: true })
    .is('read_at', null);
  if (error) throw error;
  return count ?? 0;
};

export const latestAttendanceWindow = async (sessionId: string) => {
  const rows = await must<AttendanceWindow[]>(
    supabase.from('attendance_windows').select('*').eq('session_id', sessionId).order('opens_at', { ascending: false }).limit(1),
  );
  return rows[0] ?? null;
};

export const attendanceList = (sessionId: string) =>
  must<{ student_id: string; checked_in_at: string; student: { full_name: string } | null }[]>(
    supabase
      .from('attendance')
      .select('student_id, checked_in_at, student:profiles(full_name)')
      .eq('session_id', sessionId)
      .order('checked_in_at'),
  );

export const myAttendance = async (sessionId: string, userId: string) => {
  const rows = await must<{ checked_in_at: string }[]>(
    supabase.from('attendance').select('checked_in_at').eq('session_id', sessionId).eq('student_id', userId),
  );
  return rows[0] ?? null;
};

export const listLecturers = () => must<LecturerAccount[]>(supabase.rpc('list_lecturers'));

/** Everyone in the course for whoever runs it; a student gets only their own line. */
export const courseRegister = (courseId: string) => must<Register>(supabase.rpc('course_register', { p_course: courseId }));

export const getAssignment = (id: string) => must<Assignment>(supabase.from('assignments').select('*').eq('id', id).single());

export const getExam = (id: string) => must<Exam>(supabase.from('exams').select('*').eq('id', id).single());

// ---- Writes ----------------------------------------------------------------

export const createCourse = (input: { code: string; title: string; semester: string; color: string; lecturerId: string }) =>
  write<Course>(
    supabase
      .from('courses')
      .insert({
        code: input.code.trim().toUpperCase(),
        title: input.title.trim(),
        semester: input.semester.trim() || null,
        color: input.color,
        lecturer_id: input.lecturerId,
        timezone: deviceTimezone(),
      })
      .select()
      .single(),
  );

export const updateCourse = (id: string, input: { code: string; title: string; semester: string; color: string }) =>
  write(
    supabase
      .from('courses')
      .update({
        code: input.code.trim().toUpperCase(),
        title: input.title.trim(),
        semester: input.semester.trim() || null,
        color: input.color,
      })
      .eq('id', id),
  );

// The server answers a wrong code with an empty row, not an error, so that the wrong try stays counted.
const found = <T extends { id: string }>(row: T | null) => (row?.id ? row : null);

export const joinCourse = async (code: string) => found(await write<Course | null>(supabase.rpc('join_course', { p_code: code })));

export const leaveCourse = (courseId: string, userId: string) =>
  write(supabase.from('enrolments').delete().eq('course_id', courseId).eq('student_id', userId));

export const deleteCourse = (courseId: string) => write(supabase.from('courses').delete().eq('id', courseId));

export const addSeries = (input: {
  courseId: string;
  kind: SessionKind;
  weekday: number;
  startTime: string;
  endTime: string;
  location: string;
  link: string | null;
  startsOn: string;
  endsOn: string;
}) =>
  write(
    supabase.from('class_series').insert({
      course_id: input.courseId,
      kind: input.kind,
      weekday: input.weekday,
      start_time: input.startTime,
      end_time: input.endTime,
      location: input.location.trim(),
      link: input.link,
      starts_on: input.startsOn,
      ends_on: input.endsOn,
      timezone: deviceTimezone(),
    }),
  );

export const updateSession = (
  id: string,
  patch: Partial<{ status: SessionStatus; location: string; link: string | null; starts_at: string; ends_at: string; note: string | null }>,
) => write(supabase.from('class_sessions').update(patch).eq('id', id));

export const updateSeries = (input: {
  seriesId: string;
  location?: string;
  /** Leave out to keep the link; '' takes it off. */
  link?: string;
  startTime?: string;
  endTime?: string;
  cancel?: boolean;
  note?: string;
}) =>
  write<number>(
    supabase.rpc('update_series', {
      p_series: input.seriesId,
      p_location: input.location ?? null,
      p_start_time: input.startTime ?? null,
      p_end_time: input.endTime ?? null,
      p_cancel: input.cancel ?? false,
      p_note: input.note ?? null,
      p_link: input.link ?? null,
    }),
  );

export const removeSeries = (seriesId: string) => write<number>(supabase.rpc('remove_series', { p_series: seriesId }));

export const postAnnouncement = (courseId: string, title: string, body: string) =>
  write(supabase.from('announcements').insert({ course_id: courseId, title: title.trim(), body: body.trim() }));

export const addAssignment = (courseId: string, title: string, description: string, dueAt: Date) =>
  write(
    supabase
      .from('assignments')
      .insert({ course_id: courseId, title: title.trim(), description: description.trim(), due_at: dueAt.toISOString() }),
  );

export const updateAssignment = (id: string, title: string, description: string, dueAt: Date) =>
  write(
    supabase
      .from('assignments')
      .update({ title: title.trim(), description: description.trim(), due_at: dueAt.toISOString() })
      .eq('id', id),
  );

export const deleteAssignment = (id: string) => write(supabase.from('assignments').delete().eq('id', id));

type ExamInput = { title: string; startsAt: Date; endsAt: Date; venue: string; instructions: string };
const examRow = (input: ExamInput) => ({
  title: input.title.trim(),
  starts_at: input.startsAt.toISOString(),
  ends_at: input.endsAt.toISOString(),
  venue: input.venue.trim(),
  instructions: input.instructions.trim(),
});

export const addExam = (courseId: string, input: ExamInput) =>
  write(supabase.from('exams').insert({ course_id: courseId, ...examRow(input) }));

export const updateExam = (id: string, input: ExamInput) => write(supabase.from('exams').update(examRow(input)).eq('id', id));

export const deleteExam = (id: string) => write(supabase.from('exams').delete().eq('id', id));

export const openAttendance = (sessionId: string, minutes: number) =>
  write<AttendanceWindow>(
    supabase
      .from('attendance_windows')
      .insert({ session_id: sessionId, closes_at: new Date(Date.now() + minutes * 60e3).toISOString() })
      .select()
      .single(),
  );

export const closeAttendance = (windowId: string) =>
  write(supabase.from('attendance_windows').update({ closes_at: new Date().toISOString() }).eq('id', windowId));

export const markAttendance = (sessionId: string, studentId: string, present: boolean) =>
  write(supabase.rpc('mark_attendance', { p_session: sessionId, p_student: studentId, p_present: present }));

export const checkIn = async (code: string) => found(await write<ClassSession | null>(supabase.rpc('check_in', { p_code: code })));

export const markRead = (id: string) =>
  write(supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', id));

export const markAllRead = () =>
  write(supabase.from('notifications').update({ read_at: new Date().toISOString() }).is('read_at', null));

export const updateProfile = (id: string, patch: Partial<Pick<Profile, 'full_name' | 'department' | 'student_number' | 'reminder_minutes'>>) =>
  write(supabase.from('profiles').update(patch).eq('id', id));

export const setLecturerApproved = (id: string, approved: boolean) =>
  write(supabase.from('profiles').update({ lecturer_approved: approved }).eq('id', id));

export const makeStudent = (id: string) => write(supabase.from('profiles').update({ role: 'student' }).eq('id', id));

export const deleteAccount = () => must(supabase.rpc('delete_account'));

export const savePushToken = (userId: string, token: string) =>
  must(
    supabase
      .from('push_tokens')
      .upsert({ user_id: userId, token, updated_at: new Date().toISOString() }, { onConflict: 'user_id,token' }),
  );

export const removePushToken = (userId: string, token: string) =>
  must(supabase.from('push_tokens').delete().eq('user_id', userId).eq('token', token));
