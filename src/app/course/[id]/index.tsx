import { format } from 'date-fns';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { toast } from '@/components/toast';
import { ExpandScreen, useOrigin } from '@/components/expand';
import { AssignmentRow, CourseCover, ExamRow, SessionRow } from '@/components/items';
import { Banner, BigCode, Button, Card, Empty, List, ListRow, Row, Section, Skeleton, T, text } from '@/components/ui';
import { canTeach, useMe } from '@/lib/auth';
import { useCachedQuery } from '@/lib/cache';
import {
  courseRegister,
  deleteCourse,
  enrolmentCount,
  getCourse,
  leaveCourse,
  listAnnouncements,
  listSeries,
  nextInSeries,
  removeSeries,
  sessionsBetween,
  updateSeries,
  upcomingAssignments,
  upcomingExams,
} from '@/lib/data';
import { codeLink } from '@/lib/codes';
import { confirm } from '@/lib/confirm';
import { addDays, isoDate, parseLocal, relative, startOfDay, WEEKDAYS } from '@/lib/dates';
import { goBack } from '@/lib/nav';
import { placeOf } from '@/lib/link';
import { shareText } from '@/lib/share';
import { errorMessage } from '@/lib/supabase';
import type { ClassSeries, Course } from '@/lib/types';
import { radius, space, usePalette } from '@/theme';

const ADD_ACTIONS: { title: string; sub: string; path: string }[] = [
  { title: 'Class', sub: 'Every week until a date you pick, or just once', path: 'add-series' },
  { title: 'Announcement', sub: 'Pushed to every enrolled student', path: 'announce' },
  { title: 'Assignment', sub: 'With a due date and a reminder the day before', path: 'assignment' },
  { title: 'Exam', sub: 'Shows in the exam timetable with venue', path: 'exam' },
];

export default function CourseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useMe();
  const p = usePalette();
  const [error, setError] = useState<string | null>(null);

  const course = useCachedQuery(`course-${id}`, () => getCourse(id));
  const manage = !!course.data && canTeach(me) && (course.data.lecturer_id === me.id || me.role === 'admin');
  const today = startOfDay(new Date());
  const sessions = useCachedQuery(`course-sessions-${id}`, () => sessionsBetween(today, addDays(today, 14), id));
  const series = useCachedQuery(manage ? `course-series-${id}` : null, () => listSeries(id));
  const students = useCachedQuery(manage ? `course-count-${id}` : null, () => enrolmentCount(id));
  const news = useCachedQuery(`course-news-${id}`, () => listAnnouncements(id));
  const assignments = useCachedQuery(`course-assignments-${id}`, () => upcomingAssignments(id));
  const exams = useCachedQuery(`course-exams-${id}`, () => upcomingExams(id));

  const register = useCachedQuery(`register-${id}`, () => courseRegister(id));
  const current = (series.data ?? []).filter((s) => s.ends_on >= isoDate(today));
  const mine = manage ? undefined : register.data?.students[0];

  const origin = useOrigin();
  // An exam opens its course too, but only a course card carries the course with it.
  const c = course.data ?? (origin?.same ? (origin.data as Course) : undefined);
  const run = (fn: () => Promise<unknown>) => {
    setError(null);
    return fn().catch((e) => setError(errorMessage(e)));
  };

  const cancelSeries = (s: ClassSeries) =>
    confirm(
      'Cancel the remaining classes?',
      `Every upcoming ${WEEKDAYS[s.weekday - 1]} ${s.kind} is cancelled and students are notified.`,
      'Cancel classes',
      () =>
        run(async () => {
          const n = await updateSeries({ seriesId: s.id, cancel: true });
          if (!n) throw new Error('There are no upcoming classes left to cancel.');
        }),
    );

  const dropSeries = (s: ClassSeries) =>
    confirm(
      'Take this class off the timetable?',
      'For a class added by mistake. Its upcoming dates disappear and students are told. Classes already held keep their attendance.',
      'Remove',
      () => run(() => removeSeries(s.id)),
    );

  // Looks past the two weeks shown here, so a timetable built before term starts can be changed too.
  const changeSeries = (s: ClassSeries) =>
    run(async () => {
      const next = await nextInSeries(s.id);
      if (!next) throw new Error('There are no upcoming classes left to change.');
      router.push(`/session/${next.id}?scope=series`);
    });

  if (!c) {
    return (
      <ExpandScreen origin={null} fallback="/courses">
        {course.error ? <Banner tone="danger">{course.error}</Banner> : <Skeleton />}
      </ExpandScreen>
    );
  }

  return (
    <ExpandScreen
      origin={origin}
      fallback="/courses"
      refreshing={course.refreshing}
      onRefresh={() => [course, sessions, series, students, register, news, assignments, exams].forEach((q) => q.refresh())}
      hero={
        <CourseCover
          code={c.code}
          title={c.title}
          color={c.color}
          foot={[manage ? `${students.data ?? '–'} student${students.data === 1 ? '' : 's'}` : c.lecturer?.full_name, c.semester]
            .filter(Boolean)
            .join(', ')}
        />
      }>
      {error ? <Banner tone="danger">{error}</Banner> : null}

      {manage ? (
        <Section title="Join code">
          {/* QR codes need dark on light to scan, in dark mode too. */}
          <View style={{ padding: space.md, backgroundColor: '#FFFFFF', borderRadius: radius.md, alignSelf: 'center' }}>
            <QRCode value={codeLink('join', c.join_code)} size={200} />
          </View>
          <BigCode code={c.join_code} />
          <T tone="secondary">Students scan or type this under Courses to join</T>
          <Button
            title="Share code"
            kind="secondary"
            onPress={() => shareText(`Join ${c.code} ${c.title} on Attenda with code ${c.join_code}`)}
          />
        </Section>
      ) : null}

      {manage ? (
        <Section title="Add">
          <List>
            {ADD_ACTIONS.map((a) => (
              <ListRow
                key={a.path}
                title={a.title}
                sub={a.sub}
                onPress={() => router.push(`/course/${id}/${a.path}` as never)}
                chevron
              />
            ))}
          </List>
        </Section>
      ) : null}

      <Section title="Next two weeks">
        {sessions.data?.length ? (
          <List>
            {sessions.data.map((s) => (
              <SessionRow key={s.id} s={s} />
            ))}
          </List>
        ) : sessions.loading ? (
          <Skeleton />
        ) : (
          <Empty title="No classes scheduled" body={manage ? 'Add a weekly class to build the timetable' : undefined} />
        )}
      </Section>

      {manage && current.length ? (
        <Section title="Timetable">
          {current.map((s) => {
            return (
              <Card key={s.id} style={{ gap: space.md }}>
                <View style={{ gap: 2 }}>
                  <Text style={[text.heading, { color: p.text }]}>
                    {s.starts_on === s.ends_on ? format(parseLocal(s.ends_on, '00:00')!, 'EEE d MMM') : WEEKDAYS[s.weekday - 1]}{' '}
                    <Text>
                      {s.start_time.slice(0, 5)}–{s.end_time.slice(0, 5)}
                    </Text>
                    , {s.kind}
                  </Text>
                  <T variant="small" tone="secondary">
                    {placeOf(s) || 'No room set'},{' '}
                    {s.starts_on === s.ends_on ? 'just once' : `until ${format(parseLocal(s.ends_on, '00:00')!, 'd MMM yyyy')}`}
                  </T>
                </View>
                <Row>
                  <Button
                    title={s.starts_on === s.ends_on ? 'Change' : 'Change all'}
                    kind="secondary"
                    containerStyle={{ flex: 1 }}
                    onPress={() => changeSeries(s)}
                  />
                  <Button
                    title={s.starts_on === s.ends_on ? 'Cancel' : 'Cancel all'}
                    kind="danger"
                    containerStyle={{ flex: 1 }}
                    onPress={() => cancelSeries(s)}
                  />
                </Row>
                <Button title="Added by mistake? Remove it" kind="ghost" onPress={() => dropSeries(s)} />
              </Card>
            );
          })}
        </Section>
      ) : null}

      {manage ? (
        <Section title="Attendance">
          <List>
            <ListRow
              title="Attendance register"
              sub={
                register.data?.held
                  ? `Who came to the ${register.data.held} class${register.data.held === 1 ? '' : 'es'} counted so far`
                  : 'Everyone in the course, and how often they came'
              }
              onPress={() => router.push(`/course/${id}/register`)}
              chevron
            />
          </List>
        </Section>
      ) : mine && register.data?.held ? (
        <Section title="Your attendance">
          <T>
            {mine.attended} of {register.data.held} class{register.data.held === 1 ? '' : 'es'} (
            {Math.round((mine.attended / register.data.held) * 100)}%)
          </T>
        </Section>
      ) : null}

      <Section title="Announcements">
        {news.data?.length ? (
          <List>
            {news.data.map((a) => (
              <ListRow
                key={a.id}
                title={a.title}
                // In full: this is the only place a long one can be read to the end.
                sub={
                  a.body ? (
                    <T variant="small" tone="secondary">
                      {a.body}
                    </T>
                  ) : undefined
                }
                trailing={
                  <Text style={[text.meta, { color: p.muted, alignSelf: 'flex-start', marginTop: 2 }]}>
                    {relative(a.created_at)}
                  </Text>
                }
              />
            ))}
          </List>
        ) : (
          <Empty title="No announcements" />
        )}
      </Section>

      <Section title="Assignments">
        {assignments.data?.length ? (
          <List>
            {assignments.data.map((a) => (
              <AssignmentRow
                key={a.id}
                a={a}
                full
                onPress={manage ? () => router.push(`/course/${id}/assignment?edit=${a.id}`) : undefined}
              />
            ))}
          </List>
        ) : (
          <Empty title="Nothing due" />
        )}
      </Section>

      <Section title="Exams">
        {exams.data?.length ? (
          <List>
            {exams.data.map((e) => (
              <ExamRow
                key={e.id}
                e={e}
                full
                onPress={manage ? () => router.push(`/course/${id}/exam?edit=${e.id}`) : undefined}
              />
            ))}
          </List>
        ) : (
          <Empty title="No exams scheduled" />
        )}
      </Section>

      {manage ? (
        <View style={{ gap: space.md }}>
          {/* The form is for people who can create courses, which is also who can change them. */}
          <Button title="Edit course" kind="secondary" onPress={() => router.push(`/course/new?edit=${id}`)} />
          <Button
            title="Delete course"
            kind="danger"
            onPress={() =>
              confirm(
                `Delete ${c.code}?`,
                'Its classes, assignments, exams and attendance records are deleted for everyone. Share the register first if you need it. This can’t be undone.',
                'Delete course',
                () =>
                  run(async () => {
                    await deleteCourse(id);
                    toast(`${c.code} deleted`);
                    goBack('/courses');
                  }),
              )
            }
          />
        </View>
      ) : null}

      {me.role === 'student' ? (
        <Button
          title="Leave course"
          kind="danger"
          onPress={() =>
            confirm('Leave this course?', 'Its classes disappear from your timetable.', 'Leave', () =>
              run(async () => {
                await leaveCourse(id, me.id);
                toast(`You left ${c.code}`);
                goBack('/courses');
              }),
            )
          }
        />
      ) : null}
    </ExpandScreen>
  );
}
