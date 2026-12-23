import { router, type Href } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { useMe } from '@/lib/auth';
import { useCachedQuery } from '@/lib/cache';
import { enrolmentCount, listCourses, listSeries } from '@/lib/data';
import { font, space, usePalette } from '@/theme';

import { Button, Icon, List, Section, T } from './ui';

type Step = { title: string; body: string; done: boolean; href?: Href; action: string };

function Steps({ title, steps }: { title: string; steps: Step[] }) {
  const p = usePalette();
  const current = steps.findIndex((s) => !s.done);
  return (
    <Section title={title}>
      <List>
        {steps.map((s, i) => {
          const on = i === current;
          return (
            <View key={s.title} style={styles.step}>
              <Text allowFontScaling={false} style={[styles.number, { color: on ? p.text : p.muted }]}>
                {i + 1}
              </Text>
              <View style={{ flex: 1, gap: 2 }}>
                <T variant="label" tone={on ? 'primary' : 'secondary'} style={s.done && { textDecorationLine: 'line-through' }}>
                  {s.title}
                </T>
                {s.done ? null : (
                  <T variant="small" tone="secondary">
                    {s.body}
                  </T>
                )}
                {on && s.href ? (
                  <Button
                    title={s.action}
                    onPress={() => router.push(s.href!)}
                    style={{ alignSelf: 'flex-start' }}
                    containerStyle={{ marginTop: space.md }}
                  />
                ) : null}
              </View>
              {s.done ? <Icon name="checkmark" size={24} color={p.positive} /> : null}
            </View>
          );
        })}
      </List>
    </Section>
  );
}

function StudentStart() {
  return (
    <Steps
      title="Get your timetable"
      steps={[
        {
          title: 'Join your first course',
          body: 'Ask your lecturer for the 6-character course code',
          done: false,
          href: '/courses',
          action: 'Enter a code',
        },
        { title: 'See your week', body: 'Your classes, deadlines and exams fill in by themselves', done: false, action: '' },
        { title: 'Check in at class', body: 'Scan the code on your lecturer’s screen', done: false, action: '' },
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
        {
          title: 'Create a course',
          body: 'Its code, title and a colour',
          done: !!courseId,
          href: '/course/new',
          action: 'Create a course',
        },
        {
          title: 'Add its weekly classes',
          body: 'Once per class. The whole semester fills in',
          done: !!series.data?.length,
          href: `/course/${courseId}/add-series` as Href,
          action: 'Add a class',
        },
        {
          title: 'Share the join code',
          body: 'Students enter it to get your timetable',
          done: !!students.data,
          href: `/course/${courseId}` as Href,
          action: 'See the code',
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
  step: { flexDirection: 'row', gap: space.lg, paddingVertical: 14 },
  number: { fontFamily: font.display, fontSize: 48, lineHeight: 46, width: 28 },
});
