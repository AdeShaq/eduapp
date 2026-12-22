import { format } from 'date-fns';
import { router } from 'expo-router';

import { AssignmentRow, ExamRow, NextClassBoard } from '@/components/items';
import { blocksFrom, Timeline } from '@/components/timeline';
import { Banner, Button, Card, Empty, Header, List, Screen, Section, T } from '@/components/ui';
import { canTeach, useMe } from '@/lib/auth';
import { useCachedQuery } from '@/lib/cache';
import { sessionsBetween, upcomingAssignments, upcomingExams } from '@/lib/data';
import { addDays, isoDate, isSameDay, startOfDay } from '@/lib/dates';
import type { ClassSession } from '@/lib/types';
import { useNow } from '@/lib/useNow';

function summary(classes: number, cancelled: number, due: number) {
  const parts = [classes === 0 ? 'No classes' : `${classes} class${classes === 1 ? '' : 'es'}`];
  if (cancelled) parts.push(`${cancelled} cancelled`);
  if (due) parts.push(`${due} due this week`);
  return parts.join(' · ');
}

export default function Today() {
  const me = useMe();
  const now = useNow();
  const today = startOfDay(new Date(now));
  const dayKey = isoDate(today);

  // Seven days ahead so the board can show the next class even after a free day.
  const sessions = useCachedQuery(`today-${me.id}-${dayKey}`, () => sessionsBetween(today, addDays(today, 7)));
  const assignments = useCachedQuery(`assignments-${me.id}`, () => upcomingAssignments());
  const exams = useCachedQuery(`exams-${me.id}`, () => upcomingExams());

  const all = sessions.data ?? [];
  const todays = all.filter((s) => isSameDay(new Date(s.starts_at), today));
  const todaysExams = (exams.data ?? []).filter((e) => isSameDay(new Date(e.starts_at), today));
  const next: ClassSession | undefined = all.find((s) => s.status !== 'cancelled' && new Date(s.ends_at).getTime() > now);
  const dueSoon = (assignments.data ?? []).filter((a) => new Date(a.due_at).getTime() < now + 7 * 24 * 3600e3);
  const examsSoon = (exams.data ?? []).filter((e) => new Date(e.starts_at).getTime() < now + 21 * 24 * 3600e3);
  const cancelledToday = todays.filter((s) => s.status === 'cancelled').length;
  const teacher = canTeach(me);

  const refreshing = sessions.refreshing || assignments.refreshing || exams.refreshing;
  const refresh = () => [sessions, assignments, exams].forEach((q) => q.refresh());

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <Header
        title={format(today, 'EEEE d MMMM')}
        sub={sessions.loading && !sessions.data ? ' ' : summary(todays.length - cancelledToday, cancelledToday, dueSoon.length)}
      />

      {sessions.offline && sessions.data ? <Banner>Offline. Showing the timetable saved on this phone</Banner> : null}
      {me.role === 'lecturer' && !me.lecturer_approved ? (
        <Banner>Your lecturer account is waiting for an admin to approve it. You can look around until then</Banner>
      ) : null}

      {next ? (
        <NextClassBoard s={next} onCheckIn={me.role === 'student' ? () => router.push('/check-in') : undefined} />
      ) : null}

      <Section title="Today">
        {todays.length || todaysExams.length ? (
          <Timeline day={today} blocks={blocksFrom(todays, todaysExams)} now={now} />
        ) : sessions.loading ? null : (
          <Empty icon="sunny-outline" title="No classes today" body={next ? `Next is ${next.course?.code} on ${format(new Date(next.starts_at), 'EEEE')}` : undefined} />
        )}
      </Section>

      {dueSoon.length ? (
        <Section title="Due this week">
          <List>
            {dueSoon.map((a) => (
              <AssignmentRow key={a.id} a={a} />
            ))}
          </List>
        </Section>
      ) : null}

      {examsSoon.length ? (
        <Section title="Exams in the next 3 weeks">
          <List>
            {examsSoon.map((e) => (
              <ExamRow key={e.id} e={e} />
            ))}
          </List>
        </Section>
      ) : null}

      {(teacher || me.role === 'student') && !sessions.loading && !all.length && !dueSoon.length ? (
        <Card style={{ gap: 12 }}>
          <T variant="label">{teacher ? 'Set up your first course' : 'Add your courses'}</T>
          <T variant="small" tone="secondary">
            {teacher
              ? 'Create a course, add its weekly classes, then share the join code with your students.'
              : 'Ask each lecturer for their 6-character course code and add it under Courses.'}
          </T>
          <Button
            title={teacher ? 'Create a course' : 'Join a course'}
            onPress={() => router.push(teacher ? '/course/new' : '/courses')}
          />
        </Card>
      ) : null}
    </Screen>
  );
}
