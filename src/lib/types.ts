export type Role = 'student' | 'lecturer' | 'admin';
export type SessionKind = 'lecture' | 'tutorial' | 'lab' | 'seminar';
export type SessionStatus = 'scheduled' | 'cancelled' | 'rescheduled';
export type NotificationKind = 'class_changed' | 'announcement' | 'assignment' | 'exam' | 'system';

export type Profile = {
  id: string;
  full_name: string;
  role: Role;
  lecturer_approved: boolean;
  department: string | null;
  student_number: string | null;
  reminder_minutes: number;
  created_at: string;
};

export type Course = {
  id: string;
  code: string;
  title: string;
  semester: string | null;
  color: string;
  timezone: string;
  lecturer_id: string;
  join_code: string;
  created_at: string;
  lecturer?: Pick<Profile, 'full_name'> | null;
};

export type ClassSeries = {
  id: string;
  course_id: string;
  kind: SessionKind;
  weekday: number;
  start_time: string;
  end_time: string;
  location: string;
  starts_on: string;
  ends_on: string;
  timezone: string;
  link: string | null;
};

export type ClassSession = {
  id: string;
  series_id: string | null;
  course_id: string;
  kind: SessionKind;
  starts_at: string;
  ends_at: string;
  location: string;
  status: SessionStatus;
  note: string | null;
  original_starts_at: string | null;
  link: string | null;
  course?: Pick<Course, 'code' | 'title' | 'color' | 'lecturer_id'> | null;
};

export type Announcement = {
  id: string;
  course_id: string;
  author_id: string;
  title: string;
  body: string;
  created_at: string;
};

export type Assignment = {
  id: string;
  course_id: string;
  title: string;
  description: string;
  due_at: string;
  created_at: string;
  course?: Pick<Course, 'code' | 'color'> | null;
};

export type Exam = {
  id: string;
  course_id: string;
  title: string;
  starts_at: string;
  ends_at: string;
  venue: string;
  instructions: string;
  course?: Pick<Course, 'code' | 'title' | 'color'> | null;
};

export type InboxItem = {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  data: Record<string, string>;
  read_at: string | null;
  created_at: string;
};

export type AttendanceWindow = {
  id: string;
  session_id: string;
  code: string;
  opens_at: string;
  closes_at: string;
};

/** Who came, counted over the classes where attendance was taken. */
export type Register = {
  held: number;
  students: { id: string; name: string; number: string | null; attended: number }[];
};

export type LecturerAccount = Pick<Profile, 'id' | 'full_name' | 'department' | 'lecturer_approved' | 'created_at'> & { email: string };
