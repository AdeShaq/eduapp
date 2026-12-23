import { format } from 'date-fns';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, Share, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { toast } from '@/components/toast';
import { ExpandScreen, useOrigin } from '@/components/expand';
import { AssignmentRow, CourseCover, ExamRow, SessionRow } from '@/components/items';
import { Banner, BigCode, Button, Card, Empty, List, ListRow, Row, Section, Skeleton, T, text } from '@/components/ui';
import { useMe } from '@/lib/auth';
import { useCachedQuery } from '@/lib/cache';
import {
  deleteAssignment,
  deleteExam,
  enrolmentCount,
  getCourse,
  leaveCourse,
  listAnnouncements,
  listSeries,
  nextInSeries,
  sessionsBetween,
  updateSeries,
  upcomingAssignments,
  upcomingExams,
} from '@/lib/data';
import { codeLink } from '@/lib/codes';
import { addDays, parseLocal, relative, startOfDay, WEEKDAYS } from '@/lib/dates';
import { goBack } from '@/lib/nav';
import { errorMessage } from '@/lib/supabase';
import type { ClassSeries, Course } from '@/lib/types';
import { radius, space, usePalette } from '@/theme';

function confirm(title: string, message: string, action: string, run: () => void) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${message}`)) run();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Keep', style: 'cancel' },
    { text: action, style: 'destructive', onPress: run },
  ]);
}

const ADD_ACTIONS: { title: string; sub: string; path: string }[] = [
  { title: 'Weekly class', sub: 'Repeats every week until a date you pick', path: 'add-series' },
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
  const manage = !!course.data && (course.data.lecturer_id === me.id || me.role === 'admin');
  const today = startOfDay(new Date());
  const sessions = useCachedQuery(`course-sessions-${id}`, () => sessionsBetween(today, addDays(today, 14), id));
  const series = useCachedQuery(manage ? `course-series-${id}` : null, () => listSeries(id));
  const students = useCachedQuery(manage ? `course-count-${id}` : null, () => enrolmentCount(id));
  const news = useCachedQuery(`course-news-${id}`, () => listAnnouncements(id));
  const assignments = useCachedQuery(`course-assignments-${id}`, () => upcomingAssignments(id));
  const exams = useCachedQuery(`course-exams-${id}`, () => upcomingExams(id));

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
      onRefresh={() => [course, sessions, news, assignments, exams].forEach((q) => q.refresh())}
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
            onPress={() => Share.share({ message: `Join ${c.code} ${c.title} on EduAPP with code ${c.join_code}` })}
          />
        </Section>
      ) : null}

      {manage ? (
        <Section title="Add">
          <List>
            {ADD_ACTIONS.map((a) => (
              <ListRow key={a.path} title={a.title} sub={a.sub} onPress={() => router.push(`/course/${id}/${a.path}` as never)} chevron />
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

      {manage && series.data?.length ? (
        <Section title="Weekly pattern">
          {series.data.map((s) => {
            return (
              <Card key={s.id} style={{ gap: space.md }}>
                <View style={{ gap: 2 }}>
                  <Text style={[text.heading, { color: p.text }]}>
                    {WEEKDAYS[s.weekday - 1]}{' '}
                    <Text>
                      {s.start_time.slice(0, 5)}–{s.end_time.slice(0, 5)}
                    </Text>
                    , {s.kind}
                  </Text>
                  <T variant="small" tone="secondary">
                    {s.location || 'No room set'}, until {format(parseLocal(s.ends_on, '00:00') ?? new Date(s.ends_on), 'd MMM yyyy')}
                  </T>
                </View>
                <Row>
                  <Button title="Change all" kind="secondary" containerStyle={{ flex: 1 }} onPress={() => changeSeries(s)} />
                  <Button title="Cancel all" kind="danger" containerStyle={{ flex: 1 }} onPress={() => cancelSeries(s)} />
                </Row>
              </Card>
            );
          })}
        </Section>
      ) : null}

      <Section title="Announcements">
        {news.data?.length ? (
          <List>
            {news.data.map((a) => (
              <ListRow
                key={a.id}
                title={a.title}
                sub={a.body || undefined}
                trailing={
                  <Text style={[text.meta, { color: p.muted, alignSelf: 'flex-start', marginTop: 2 }]}>{relative(a.created_at)}</Text>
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
                onPress={
                  manage ? () => confirm('Delete this assignment?', a.title, 'Delete', () => run(() => deleteAssignment(a.id))) : null
                }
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
                onPress={manage ? () => confirm('Delete this exam?', e.title, 'Delete', () => run(() => deleteExam(e.id))) : null}
              />
            ))}
          </List>
        ) : (
          <Empty title="No exams scheduled" />
        )}
      </Section>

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
