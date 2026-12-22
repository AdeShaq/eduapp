import { format } from 'date-fns';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, Share, Text, View } from 'react-native';

import { AssignmentRow, ExamRow, SessionRow } from '@/components/items';
import {
  Banner,
  Button,
  Card,
  CourseDot,
  Empty,
  Icon,
  Keycaps,
  List,
  ListRow,
  Row,
  Screen,
  Section,
  T,
  text,
  type IconName,
} from '@/components/ui';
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
import { addDays, parseLocal, relative, startOfDay, WEEKDAYS } from '@/lib/dates';
import { goBack } from '@/lib/nav';
import { errorMessage } from '@/lib/supabase';
import type { ClassSeries } from '@/lib/types';
import { font, space, usePalette } from '@/theme';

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

const ADD_ACTIONS: { title: string; sub: string; icon: IconName; path: string }[] = [
  { title: 'Weekly class', sub: 'Repeats every week until a date you pick', icon: 'repeat-outline', path: 'add-series' },
  { title: 'Announcement', sub: 'Pushed to every enrolled student', icon: 'megaphone-outline', path: 'announce' },
  { title: 'Assignment', sub: 'With a due date and a reminder the day before', icon: 'document-text-outline', path: 'assignment' },
  { title: 'Exam', sub: 'Shows in the exam timetable with venue', icon: 'school-outline', path: 'exam' },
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

  const c = course.data;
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
    return <Screen edges={[]}>{course.error ? <Banner tone="danger">{course.error}</Banner> : null}</Screen>;
  }

  return (
    <Screen edges={[]} refreshing={course.refreshing} onRefresh={() => [course, sessions, news, assignments, exams].forEach((q) => q.refresh())}>
      <Stack.Screen options={{ title: c.code }} />
      <View style={{ gap: 6 }}>
        <Row>
          <CourseDot color={c.color} />
          <Text style={[text.meta, { color: p.text2, fontFamily: font.monoMedium }]}>{c.code}</Text>
          {c.semester ? (
            <T variant="small" tone="muted">
              {c.semester}
            </T>
          ) : null}
        </Row>
        <T variant="title">{c.title}</T>
        {c.lecturer?.full_name && !manage ? <T tone="secondary">{c.lecturer.full_name}</T> : null}
      </View>

      {error ? <Banner tone="danger">{error}</Banner> : null}

      {manage ? (
        <Card style={{ gap: space.lg, padding: space.xl }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <T variant="small" tone="secondary">
              Join code
            </T>
            <Text style={[text.meta, { color: p.muted }]}>
              {students.data ?? '–'} student{students.data === 1 ? '' : 's'}
            </Text>
          </View>
          <Keycaps code={c.join_code} />
          <Button
            title="Share code"
            kind="secondary"
            icon="share-outline"
            onPress={() => Share.share({ message: `Join ${c.code} ${c.title} on EduAPP with code ${c.join_code}` })}
          />
        </Card>
      ) : null}

      {manage ? (
        <Section title="Add">
          <List>
            {ADD_ACTIONS.map((a) => (
              <ListRow
                key={a.path}
                leading={<Icon name={a.icon} />}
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
        ) : (
          <Empty icon="calendar-clear-outline" title="No classes scheduled" body={manage ? 'Add a weekly class to build the timetable' : undefined} />
        )}
      </Section>

      {manage && series.data?.length ? (
        <Section title="Weekly pattern">
          {series.data.map((s) => {
            return (
              <Card key={s.id} style={{ gap: space.md }}>
                <View style={{ gap: 2 }}>
                  <Text style={[text.label, { color: p.text }]}>
                    {WEEKDAYS[s.weekday - 1]}{' '}
                    <Text style={{ fontFamily: font.monoMedium }}>
                      {s.start_time.slice(0, 5)}–{s.end_time.slice(0, 5)}
                    </Text>{' '}
                    · {s.kind}
                  </Text>
                  <T variant="small" tone="secondary">
                    {s.location || 'No room set'} · until {format(parseLocal(s.ends_on, '00:00') ?? new Date(s.ends_on), 'd MMM yyyy')}
                  </T>
                </View>
                <Row>
                  <Button
                    title="Change all"
                    kind="secondary"
                    style={{ flex: 1 }}
                    onPress={() => changeSeries(s)}
                  />
                  <Button title="Cancel all" kind="danger" style={{ flex: 1 }} onPress={() => cancelSeries(s)} />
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
                trailing={<Text style={[text.meta, { color: p.muted, alignSelf: 'flex-start', marginTop: 2 }]}>{relative(a.created_at)}</Text>}
              />
            ))}
          </List>
        ) : (
          <Empty icon="megaphone-outline" title="No announcements" />
        )}
      </Section>

      <Section title="Assignments">
        {assignments.data?.length ? (
          <List>
            {assignments.data.map((a) => (
              <AssignmentRow
                key={a.id}
                a={a}
                onPress={manage ? () => confirm('Delete this assignment?', a.title, 'Delete', () => run(() => deleteAssignment(a.id))) : () => {}}
              />
            ))}
          </List>
        ) : (
          <Empty icon="document-text-outline" title="Nothing due" />
        )}
      </Section>

      <Section title="Exams">
        {exams.data?.length ? (
          <List>
            {exams.data.map((e) => (
              <ExamRow
                key={e.id}
                e={e}
                onPress={manage ? () => confirm('Delete this exam?', e.title, 'Delete', () => run(() => deleteExam(e.id))) : () => {}}
              />
            ))}
          </List>
        ) : (
          <Empty icon="school-outline" title="No exams scheduled" />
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
                goBack('/courses');
              }),
            )
          }
        />
      ) : null}
    </Screen>
  );
}
