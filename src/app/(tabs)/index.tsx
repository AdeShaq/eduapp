import { router } from 'expo-router';
import { View } from 'react-native';

import { AssignmentRow, ExamRow, SessionCard } from '@/components/items';
import { Banner, Button, Card, Empty, Row, Screen, Section, T } from '@/components/ui';
import { canTeach, useMe } from '@/lib/auth';
import { useCachedQuery } from '@/lib/cache';
import { sessionsBetween, upcomingAssignments, upcomingExams } from '@/lib/data';
import { addDays, isoDate, relative, startOfDay, timeRange } from '@/lib/dates';
import type { ClassSession } from '@/lib/types';
import { useNow } from '@/lib/useNow';
import { space, usePalette } from '@/theme';

function greeting(d = new Date()) {
  const h = d.getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export default function Today() {
  const me = useMe();
  const p = usePalette();
  const now = useNow();
  const today = startOfDay(new Date(now));
  const dayKey = isoDate(today);

  const sessions = useCachedQuery(`today-${me.id}-${dayKey}`, () => sessionsBetween(today, addDays(today, 2)));
  const assignments = useCachedQuery(`assignments-${me.id}`, () => upcomingAssignments());
  const exams = useCachedQuery(`exams-${me.id}`, () => upcomingExams());

  const all = sessions.data ?? [];
  const tomorrowStart = addDays(today, 1).getTime();
  const todays = all.filter((s) => new Date(s.starts_at).getTime() < tomorrowStart);
  const tomorrow = all.filter((s) => new Date(s.starts_at).getTime() >= tomorrowStart);
  const next: ClassSession | undefined = all.find(
    (s) => s.status !== 'cancelled' && new Date(s.ends_at).getTime() > now,
  );

  const dueSoon = (assignments.data ?? []).filter((a) => new Date(a.due_at).getTime() < now + 7 * 24 * 3600e3);
  const examsSoon = (exams.data ?? []).filter((e) => new Date(e.starts_at).getTime() < now + 21 * 24 * 3600e3);
  const refreshing = sessions.refreshing || assignments.refreshing || exams.refreshing;
  const refresh = () => {
    sessions.refresh();
    assignments.refresh();
    exams.refresh();
  };

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <View style={{ gap: 2 }}>
        <T muted>{greeting()}</T>
        <T variant="title">{me.full_name.split(' ')[0] || 'there'}</T>
      </View>

      {sessions.offline && sessions.data ? <Banner>Offline. Showing your last saved timetable.</Banner> : null}
      {me.role === 'lecturer' && !me.lecturer_approved ? (
        <Banner>Your lecturer account is waiting for admin approval. You can look around in the meantime.</Banner>
      ) : null}

      {next ? (
        <Card stripe={next.course?.color} onPress={() => router.push(`/session/${next.id}`)} style={{ gap: space.sm }}>
          <T variant="small" color={p.accent} style={{ fontWeight: '700' }}>
            {new Date(next.starts_at).getTime() <= now ? 'HAPPENING NOW' : `NEXT · ${relative(next.starts_at).toUpperCase()}`}
          </T>
          <T variant="heading">
            {next.course?.code} · {next.course?.title}
          </T>
          <T muted>
            {timeRange(next.starts_at, next.ends_at)}
            {next.location ? ` · ${next.location}` : ''}
          </T>
          {me.role === 'student' ? (
            <Button title="Check in" icon="qr-code-outline" kind="secondary" onPress={() => router.push('/check-in')} />
          ) : null}
        </Card>
      ) : null}

      <Section title="Today">
        {todays.length ? (
          todays.map((s) => <SessionCard key={s.id} s={s} />)
        ) : sessions.loading ? null : (
          <Empty icon="sunny-outline" title="No classes today" />
        )}
      </Section>

      {tomorrow.length ? (
        <Section title="Tomorrow">
          {tomorrow.map((s) => (
            <SessionCard key={s.id} s={s} />
          ))}
        </Section>
      ) : null}

      {dueSoon.length ? (
        <Section title="Due this week">
          {dueSoon.map((a) => (
            <AssignmentRow key={a.id} a={a} />
          ))}
        </Section>
      ) : null}

      {examsSoon.length ? (
        <Section title="Exams coming up">
          {examsSoon.map((e) => (
            <ExamRow key={e.id} e={e} />
          ))}
        </Section>
      ) : null}

      {(canTeach(me) || me.role === 'student') && !sessions.loading && !sessions.data?.length && !dueSoon.length ? (
        <Card>
          <T variant="label">Get started</T>
          <T variant="small" muted>
            {canTeach(me)
              ? 'Create a course, add its weekly classes, then share the join code with your students.'
              : 'Ask your lecturer for the course join code and add it under Courses.'}
          </T>
          <Row style={{ marginTop: space.sm }}>
            <Button title={canTeach(me) ? 'Create a course' : 'Join a course'} onPress={() => router.push(canTeach(me) ? '/course/new' : '/courses')} />
          </Row>
        </Card>
      ) : null}
    </Screen>
  );
}
