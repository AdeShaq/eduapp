import { format } from 'date-fns';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, Share, View } from 'react-native';

import { AssignmentRow, ExamRow, SessionCard } from '@/components/items';
import { Banner, Button, Card, Empty, Row, Screen, Section, T } from '@/components/ui';
import { goBack } from '@/lib/nav';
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
import { relative, startOfDay, addDays, parseLocal, WEEKDAYS } from '@/lib/dates';
import { errorMessage } from '@/lib/supabase';
import type { ClassSeries } from '@/lib/types';
import { space, usePalette } from '@/theme';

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
      'Cancel remaining classes?',
      `Every upcoming ${WEEKDAYS[s.weekday - 1]} ${s.kind} will be cancelled and students notified.`,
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
      <Screen edges={[]}>
        {course.error ? <Banner tone="danger">{course.error}</Banner> : null}
      </Screen>
    );
  }

  return (
    <Screen edges={[]} refreshing={course.refreshing} onRefresh={() => [course, sessions, news, assignments, exams].forEach((q) => q.refresh())}>
      <Stack.Screen options={{ title: c.code }} />
      <View style={{ gap: space.xs, borderLeftWidth: 4, borderLeftColor: c.color, paddingLeft: space.md }}>
        <T variant="small" muted>
          {c.code}
          {c.semester ? ` · ${c.semester}` : ''}
        </T>
        <T variant="title">{c.title}</T>
        {c.lecturer?.full_name ? <T muted>{c.lecturer.full_name}</T> : null}
      </View>

      {error ? <Banner tone="danger">{error}</Banner> : null}

      {manage ? (
        <Card style={{ gap: space.sm }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View>
              <T variant="small" muted>
                Join code
              </T>
              <T variant="mono" color={p.accent}>
                {c.join_code}
              </T>
            </View>
            <T variant="small" muted>
              {students.data ?? '–'} student{students.data === 1 ? '' : 's'}
            </T>
          </Row>
          <Button
            title="Share code"
            kind="secondary"
            icon="share-outline"
            onPress={() => Share.share({ message: `Join ${c.code} ${c.title} on EduAPP with code ${c.join_code}` })}
          />
        </Card>
      ) : null}

      {manage ? (
        <View style={{ gap: space.sm }}>
          <Row>
            <Button title="Weekly class" icon="repeat" kind="secondary" style={{ flex: 1 }} onPress={() => router.push(`/course/${id}/add-series`)} />
            <Button title="Announce" icon="megaphone-outline" kind="secondary" style={{ flex: 1 }} onPress={() => router.push(`/course/${id}/announce`)} />
          </Row>
          <Row>
            <Button title="Assignment" icon="document-text-outline" kind="secondary" style={{ flex: 1 }} onPress={() => router.push(`/course/${id}/assignment`)} />
            <Button title="Exam" icon="school-outline" kind="secondary" style={{ flex: 1 }} onPress={() => router.push(`/course/${id}/exam`)} />
          </Row>
        </View>
      ) : null}

      <Section title="Next two weeks">
        {sessions.data?.length ? (
          sessions.data.map((s) => <SessionCard key={s.id} s={s} showDate />)
        ) : (
          <Empty icon="calendar-clear-outline" title="No classes scheduled" body={manage ? 'Add a weekly class to build the timetable.' : undefined} />
        )}
      </Section>

      {manage && series.data?.length ? (
        <Section title="Weekly pattern">
          {series.data.map((s) => {
            return (
              <Card key={s.id}>
                <T variant="label">
                  {WEEKDAYS[s.weekday - 1]} {s.start_time.slice(0, 5)}–{s.end_time.slice(0, 5)} · {s.kind}
                </T>
                <T variant="small" muted>
                  {s.location || 'No room set'} · until {format(parseLocal(s.ends_on, '00:00') ?? new Date(s.ends_on), 'd MMM yyyy')}
                </T>
                <Row style={{ marginTop: space.sm }}>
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
          news.data.map((a) => (
            <Card key={a.id}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T variant="label" style={{ flex: 1 }}>
                  {a.title}
                </T>
                <T variant="small" muted>
                  {relative(a.created_at)}
                </T>
              </Row>
              {a.body ? <T variant="small">{a.body}</T> : null}
            </Card>
          ))
        ) : (
          <Empty icon="megaphone-outline" title="No announcements" />
        )}
      </Section>

      <Section title="Assignments">
        {assignments.data?.length ? (
          assignments.data.map((a) => (
            <AssignmentRow
              key={a.id}
              a={a}
              onPress={manage ? () => confirm('Delete assignment?', a.title, 'Delete', () => run(() => deleteAssignment(a.id))) : () => {}}
            />
          ))
        ) : (
          <Empty icon="document-text-outline" title="Nothing due" />
        )}
      </Section>

      <Section title="Exams">
        {exams.data?.length ? (
          exams.data.map((e) => (
            <ExamRow
              key={e.id}
              e={e}
              onPress={manage ? () => confirm('Delete exam?', e.title, 'Delete', () => run(() => deleteExam(e.id))) : () => {}}
            />
          ))
        ) : (
          <Empty icon="school-outline" title="No exams scheduled" />
        )}
      </Section>

      {me.role === 'student' ? (
        <Button
          title="Leave course"
          kind="danger"
          onPress={() =>
            confirm('Leave this course?', 'Its classes will disappear from your timetable.', 'Leave', () =>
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
