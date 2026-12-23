import { format } from 'date-fns';
import { router } from 'expo-router';
import { View } from 'react-native';

import { GetStarted } from '@/components/get-started';
import { ClassDeck } from '@/components/class-card';
import { AssignmentRow, DayList, ExamRow } from '@/components/items';
import { blocksFrom } from '@/components/timeline';
import { Banner, Button, Empty, Header, List, Screen, Section, Skeleton } from '@/components/ui';
import { canTeach, useMe } from '@/lib/auth';
import { useCachedQuery } from '@/lib/cache';
import { sessionsBetween, upcomingAssignments, upcomingExams } from '@/lib/data';
import { addDays, isoDate, isSameDay, startOfDay } from '@/lib/dates';
import type { ClassSession } from '@/lib/types';
import { openLink } from '@/lib/link';
import { useNow } from '@/lib/useNow';
import { space } from '@/theme';

function summary(classes: number, cancelled: number, due: number) {
  const parts = [classes === 0 ? 'no classes' : `${classes} class${classes === 1 ? '' : 'es'}`];
  if (cancelled) parts.push(`${cancelled} cancelled`);
  if (due) parts.push(`${due} due this week`);
  return parts.join(', ');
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
  // What is left of today, or the next class after a free day.
  const left = todays.filter((s) => s.status !== 'cancelled' && new Date(s.ends_at).getTime() > now);
  const deck = left.length ? left : next ? [next] : [];
  const dueSoon = (assignments.data ?? []).filter((a) => new Date(a.due_at).getTime() < now + 7 * 24 * 3600e3);
  const examsSoon = (exams.data ?? []).filter((e) => new Date(e.starts_at).getTime() < now + 21 * 24 * 3600e3);
  const cancelledToday = todays.filter((s) => s.status === 'cancelled').length;
  const teacher = canTeach(me);
  const soon = deck.length > 0 && new Date(deck[0].starts_at).getTime() - now < 15 * 60e3;
  const joinLink = soon ? deck[0].link : null;

  const refreshing = sessions.refreshing || assignments.refreshing || exams.refreshing;
  const refresh = () => [sessions, assignments, exams].forEach((q) => q.refresh());

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <Header
        title={format(today, 'EEEE')}
        sub={`${format(today, 'd MMMM')}${sessions.loading && !sessions.data ? '' : `, ${summary(todays.length - cancelledToday, cancelledToday, dueSoon.length)}`}`}
        action={
          me.role === 'student' ? (
            <Button
              title="Check in"
              icon="qr-code-outline"
              kind="secondary"
              onPress={() => router.push('/check-in')}
              style={{ minHeight: 44 }}
            />
          ) : null
        }
      />

      {sessions.offline && sessions.data ? <Banner>Offline. Showing the timetable saved on this phone</Banner> : null}
      {me.role === 'lecturer' && !me.lecturer_approved ? (
        <Banner>Your teaching account is waiting for an admin to approve it. You can look around until then</Banner>
      ) : null}

      {deck.length ? (
        <View style={{ gap: space.lg }}>
          {/* A class that starts or ends reshuffles the day, so the deck starts again from the top. */}
          <ClassDeck key={deck.map((d) => d.id).join()} sessions={deck} hrefOf={(i) => `/session/${deck[i].id}`} />
          {joinLink ? (
            <Button title={`Join ${deck[0].course?.code ?? 'class'} online`} icon="videocam-outline" onPress={() => openLink(joinLink)} />
          ) : null}
          {me.role === 'student' && soon ? (
            <Button
              title={`Check in to ${deck[0].course?.code ?? 'class'}`}
              kind={joinLink ? 'secondary' : 'primary'}
              onPress={() => router.push('/check-in')}
            />
          ) : null}
        </View>
      ) : null}

      {/* One group, so nothing is left behind when there is no card to show. */}
      <>
        <GetStarted teacher={teacher} />
        <Section title="All day">
          {todays.length || todaysExams.length ? (
            <DayList blocks={blocksFrom(todays, todaysExams)} now={now} />
          ) : sessions.loading ? (
            <Skeleton />
          ) : (
            <Empty
              title="No classes today"
              body={next ? `Next is ${next.course?.code} on ${format(new Date(next.starts_at), 'EEEE')}` : undefined}
            />
          )}
        </Section>
      </>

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
    </Screen>
  );
}
