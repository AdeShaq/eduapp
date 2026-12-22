import { differenceInCalendarDays, format } from 'date-fns';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { dateTime, dayLabel, relative, time } from '@/lib/dates';
import type { Assignment, ClassSession, Exam } from '@/lib/types';
import { useNow } from '@/lib/useNow';
import { space, usePalette } from '@/theme';

import { LiveDot, Press, Progress } from './motion';
import { Badge, CourseDot, CourseTile, Hero, Icon, ListRow, T, text } from './ui';

const KIND_LABEL = { lecture: 'Lecture', tutorial: 'Tutorial', lab: 'Lab', seminar: 'Seminar' } as const;

const span = (mins: number) => (mins < 60 ? `${mins} min` : `${Math.floor(mins / 60)} h${mins % 60 ? ` ${mins % 60} min` : ''}`);

function countdown(startMs: number, endMs: number, now: number) {
  const mins = Math.max(1, Math.ceil(((now >= startMs ? endMs : startMs) - now) / 60e3));
  if (now >= startMs) return `${span(mins)} left`;
  if (mins < 24 * 60) return `In ${span(mins)}`;
  const days = differenceInCalendarDays(startMs, now);
  return days === 1 ? 'In 1 day' : `In ${days} days`;
}

/**
 * A class set large in its course's colour: time, course, room and a countdown.
 * Today leads with it, and the class screen opens with the same block.
 */
export function ClassHero({ s, onPress, action }: { s: ClassSession; onPress?: () => void; action?: ReactNode }) {
  const p = usePalette();
  const now = useNow(10_000);
  const start = new Date(s.starts_at).getTime();
  const end = new Date(s.ends_at).getTime();
  const cancelled = s.status === 'cancelled';
  const live = !cancelled && now >= start && now < end;
  const minsToStart = (start - now) / 60e3;
  // The bar fills through the class, or through the last hour before it.
  const progress = live ? (now - start) / (end - start) : minsToStart > 0 && minsToStart <= 60 ? 1 - minsToStart / 60 : null;
  const ink = cancelled ? p.text : '#FFFFFF';
  const soft = cancelled ? p.text2 : 'rgba(255, 255, 255, 0.86)';

  const body = (
    <Hero color={s.course?.color} ghost={s.course?.code} off={cancelled}>
      <View style={styles.heroTop}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          {live ? <LiveDot color="#FFFFFF" size={10} /> : null}
          <T variant="label" color={ink}>
            {cancelled ? 'Cancelled' : live ? 'Happening now' : now >= end ? 'Finished' : dayLabel(new Date(s.starts_at))}
          </T>
        </View>
        {!cancelled && now < end ? (
          <View style={styles.countdown}>
            <Text style={[text.label, { color: '#FFFFFF', fontVariant: ['tabular-nums'] }]}>{countdown(start, end, now)}</Text>
          </View>
        ) : null}
      </View>
      <View>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.sm }}>
          <T variant="figure" color={ink} style={cancelled && { textDecorationLine: 'line-through' }}>
            {time(s.starts_at)}
          </T>
          <T variant="heading" color={soft}>
            to {time(s.ends_at)}
          </T>
        </View>
        <T variant="heading" color={ink} numberOfLines={3}>
          {s.course?.title}
        </T>
        <T variant="small" color={soft} style={{ marginTop: 2 }}>
          {s.course?.code} · {KIND_LABEL[s.kind]}
        </T>
      </View>
      {progress !== null ? <Progress value={progress} color="#FFFFFF" track="rgba(255, 255, 255, 0.28)" /> : null}
      <View style={styles.heroFoot}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
          <Icon name="location" color={soft} />
          <T variant="label" color={ink} numberOfLines={2} style={{ flex: 1 }}>
            {s.location || 'Room not set'}
          </T>
        </View>
        {action}
      </View>
      {s.status === 'rescheduled' && s.original_starts_at ? (
        <T variant="small" color={soft}>
          Moved from {dateTime(s.original_starts_at)}
        </T>
      ) : null}
    </Hero>
  );
  return onPress ? (
    <Press onPress={onPress} scaleTo={0.98}>
      {body}
    </Press>
  ) : (
    body
  );
}

/** A class as a list row: date and time on the left in figures. */
export function SessionRow({ s }: { s: ClassSession }) {
  const p = usePalette();
  const cancelled = s.status === 'cancelled';
  return (
    <ListRow
      onPress={() => router.push(`/session/${s.id}`)}
      leading={<CourseDot color={cancelled ? p.muted : s.course?.color} />}
      title={
        <Text style={[text.label, { color: cancelled ? p.muted : p.text }, cancelled && { textDecorationLine: 'line-through' }]}>
          {format(new Date(s.starts_at), 'EEE d MMM')} · {time(s.starts_at)}–{time(s.ends_at)}
        </Text>
      }
      sub={`${KIND_LABEL[s.kind]}${s.location ? ` · ${s.location}` : ''}${s.note ? ` · ${s.note}` : ''}`}
      trailing={
        cancelled ? <Badge label="Cancelled" tone="danger" /> : s.status === 'rescheduled' ? <Badge label="Moved" tone="warn" /> : null
      }
      chevron
    />
  );
}

export function AssignmentRow({ a, onPress }: { a: Assignment; onPress?: (() => void) | null }) {
  const now = useNow();
  const due = new Date(a.due_at).getTime();
  const overdue = due < now;
  const soon = !overdue && due - now < 48 * 3600e3;
  return (
    <ListRow
      onPress={onPress === undefined ? () => router.push(`/course/${a.course_id}`) : (onPress ?? undefined)}
      leading={
        a.course?.code ? <CourseTile code={a.course.code} color={a.course.color} size={42} /> : <CourseDot color={a.course?.color} />
      }
      title={a.title}
      sub={`Due ${dateTime(a.due_at).replace(/^To/, 'to')}`}
      trailing={<Badge label={overdue ? 'Past due' : relative(a.due_at)} tone={overdue ? 'danger' : soon ? 'warn' : 'neutral'} />}
    />
  );
}

export function ExamRow({ e, onPress }: { e: Exam; onPress?: (() => void) | null }) {
  const seat = e.exam_seats?.[0]?.seat;
  const where = [e.venue, seat && `Seat ${seat}`].filter(Boolean).join(' · ');
  return (
    <ListRow
      onPress={onPress === undefined ? () => router.push(`/course/${e.course_id}`) : (onPress ?? undefined)}
      leading={
        e.course?.code ? <CourseTile code={e.course.code} color={e.course.color} size={42} /> : <CourseDot color={e.course?.color} />
      }
      title={e.title}
      sub={`${dateTime(e.starts_at)}–${time(e.ends_at)}${where ? ` · ${where}` : ''}`}
      trailing={<Badge label={relative(e.starts_at)} />}
    />
  );
}

const styles = StyleSheet.create({
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 32 },
  countdown: { backgroundColor: 'rgba(8, 10, 30, 0.24)', borderRadius: 999, paddingHorizontal: space.md, paddingVertical: 6 },
  heroFoot: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44 },
});
