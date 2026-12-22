import { router, type Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useMe } from '@/lib/auth';
import { useCachedQuery } from '@/lib/cache';
import { enrolmentCount, listCourses, listSeries } from '@/lib/data';
import { font, space, usePalette } from '@/theme';

import { Press, Progress } from './motion';
import { Card, Icon, T } from './ui';

type Step = { title: string; body: string; done: boolean; href?: Href };

function Steps({ title, steps }: { title: string; steps: Step[] }) {
  const p = usePalette();
  const done = steps.filter((s) => s.done).length;
  const current = steps.findIndex((s) => !s.done);
  return (
    <Card style={{ gap: space.lg, padding: space.xl }}>
      <View style={{ gap: space.md }}>
        <T variant="heading">{title}</T>
        <Progress value={done / steps.length} color={p.accent} track={p.raised} />
      </View>
      {steps.map((s, i) => {
        const on = i === current;
        const row = (
          <View style={styles.step}>
            <View style={[styles.mark, { backgroundColor: s.done ? p.positive : on ? p.primary : p.raised }]}>
              {s.done ? (
                <Icon name="checkmark" size={16} color={p.surface} />
              ) : (
                <T variant="label" color={on ? p.onPrimary : p.muted}>
                  {i + 1}
                </T>
              )}
            </View>
            <View style={{ flex: 1 }}>
              <T variant="label" tone={s.done ? 'muted' : 'primary'} style={{ fontFamily: font.semibold }}>
                {s.title}
              </T>
              {s.done ? null : (
                <T variant="small" tone="secondary">
                  {s.body}
                </T>
              )}
            </View>
            {on && s.href ? <Icon name="arrow-forward" size={20} color={p.accent} /> : null}
          </View>
        );
        return on && s.href ? (
          <Press key={s.title} accessibilityRole="button" onPress={() => router.push(s.href!)}>
            {row}
          </Press>
        ) : (
          <View key={s.title}>{row}</View>
        );
      })}
    </Card>
  );
}

function StudentStart() {
  return (
    <Steps
      title="Get your timetable"
      steps={[
        { title: 'Join your first course', body: 'Ask your lecturer for the 6-character course code', done: false, href: '/courses' },
        { title: 'See your week', body: 'Your classes, deadlines and exams fill in by themselves', done: false },
        { title: 'Check in at class', body: 'Scan the code on your lecturer’s screen', done: false },
      ]}
    />
  );
}

function TeacherStart({ courseId }: { courseId?: string }) {
  const series = useCachedQuery(courseId ? `course-series-${courseId}` : null, () => listSeries(courseId!));
  const students = useCachedQuery(courseId ? `course-count-${courseId}` : null, () => enrolmentCount(courseId!));
  // Wait for both answers, so finished steps don't flash up as unfinished.
  if (courseId && (series.data === undefined || students.data === undefined)) return null;
  if (series.data?.length && students.data) return null;
  return (
    <Steps
      title="Set up your first course"
      steps={[
        { title: 'Create a course', body: 'Its code, title and a colour', done: !!courseId, href: '/course/new' },
        {
          title: 'Add its weekly classes',
          body: 'Once per class. The whole semester fills in',
          done: !!series.data?.length,
          href: `/course/${courseId}/add-series` as Href,
        },
        {
          title: 'Share the join code',
          body: 'Students enter it to get your timetable',
          done: !!students.data,
          href: `/course/${courseId}` as Href,
        },
      ]}
    />
  );
}

/** The first few things to do, shown on Today until they're done. */
export function GetStarted({ teacher }: { teacher: boolean }) {
  const me = useMe();
  const courses = useCachedQuery(`courses-${me.id}`, listCourses);
  if (!courses.data) return null;
  if (!teacher) return me.role === 'student' && !courses.data.length ? <StudentStart /> : null;
  // An admin sees every course, and may never teach one.
  if (me.role === 'admin' && courses.data.length) return null;
  return <TeacherStart courseId={courses.data.find((c) => c.lecturer_id === me.id)?.id} />;
}

const styles = StyleSheet.create({
  step: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 40 },
  mark: { width: 32, height: 32, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
});
