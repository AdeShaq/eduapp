import { format } from 'date-fns';
import { router } from 'expo-router';
import { Fragment } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { dateTime, relative, time } from '@/lib/dates';
import type { Assignment, ClassSession, Exam } from '@/lib/types';
import { useNow } from '@/lib/useNow';
import { cover, font, space, usePalette } from '@/theme';

import { KIND_LABEL } from './class-card';
import { Press } from './motion';
import type { Block } from './timeline';
import { Badge, CourseTag, ListRow, T, text } from './ui';

/**
 * The whole day as a printed timetable: a time column, what is on, and the free
 * hours between. An orange rule marks now.
 */
export function DayList({ blocks, now }: { blocks: Block[]; now: number }) {
  const p = usePalette();
  // Now sits above the first thing that hasn't started.
  const nowAt = blocks.findIndex((b) => b.start > now);
  const nowLine = (
    <View style={styles.now}>
      <Text allowFontScaling={false} style={[styles.time, { color: p.now }]}>
        {time(new Date(now).toISOString())}
      </Text>
      <View style={{ flex: 1, height: 3, backgroundColor: p.now }} />
    </View>
  );
  return (
    <View style={{ borderTopWidth: 2, borderColor: p.text }}>
      {blocks.map((b, i) => {
        const cancelled = b.status === 'cancelled';
        const past = b.end <= now;
        const busyUntil = Math.max(0, ...blocks.slice(0, i).map((x) => (x.status === 'cancelled' ? 0 : x.end)));
        const gap = busyUntil ? Math.round((b.start - busyUntil) / 60e3) : 0;
        const note = cancelled ? 'Cancelled' : b.status === 'rescheduled' ? 'Moved' : b.status === 'exam' ? 'Exam' : null;
        return (
          <Fragment key={b.id}>
            {gap >= 45 && !cancelled ? (
              <T variant="small" tone="secondary" style={styles.gap}>
                {gap >= 60 ? `${Math.floor(gap / 60)} h ${gap % 60 ? `${gap % 60} min ` : ''}free` : `${gap} min free`}
              </T>
            ) : null}
            {i === nowAt ? nowLine : null}
            <Press
              onPress={() => router.push(b.href as never)}
              accessibilityRole="button"
              accessibilityLabel={`${b.code} ${b.title}, ${time(new Date(b.start).toISOString())}${note ? `, ${note.toLowerCase()}` : ''}`}
              scaleTo={0.985}
              style={[styles.line, i > 0 && i !== nowAt && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: p.line }]}>
              <View>
                <Text
                  allowFontScaling={false}
                  style={[styles.time, { color: past || cancelled ? p.muted : p.text }, cancelled && styles.struck]}>
                  {time(new Date(b.start).toISOString())}
                </Text>
                <T variant="meta" tone="muted">
                  to {time(new Date(b.end).toISOString())}
                </T>
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <T variant="label" color={past || cancelled ? p.muted : p.text} numberOfLines={2} style={cancelled && styles.struck}>
                  {b.title}
                </T>
                <T variant="small" tone={past || cancelled ? 'muted' : 'secondary'} numberOfLines={2}>
                  {[note, b.location].filter(Boolean).join(', ')}
                </T>
              </View>
              <CourseTag code={b.code} color={b.color} off={past || cancelled} />
            </Press>
          </Fragment>
        );
      })}
      {nowAt === -1 ? nowLine : null}
    </View>
  );
}

/** A class in a course's own list: the date does the work, so no course name. */
export function SessionRow({ s }: { s: ClassSession }) {
  const p = usePalette();
  const cancelled = s.status === 'cancelled';
  const d = new Date(s.starts_at);
  return (
    <ListRow
      onPress={() => router.push(`/session/${s.id}`)}
      leading={
        <View style={{ width: 56 }}>
          <Text
            allowFontScaling={false}
            style={{ fontFamily: font.display, fontSize: 32, lineHeight: 32, color: cancelled ? p.muted : p.text }}>
            {format(d, 'd')}
          </Text>
          <T variant="meta" tone="secondary">
            {format(d, 'EEE MMM')}
          </T>
        </View>
      }
      title={
        <T variant="label" color={cancelled ? p.muted : p.text} style={cancelled && styles.struck}>
          {time(s.starts_at)} to {time(s.ends_at)}
        </T>
      }
      sub={[KIND_LABEL[s.kind], s.location, s.note].filter(Boolean).join(', ')}
      trailing={
        cancelled ? <Badge label="Cancelled" tone="danger" /> : s.status === 'rescheduled' ? <Badge label="Moved" tone="strong" /> : null
      }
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
      leading={a.course?.code ? <CourseTag code={a.course.code} color={a.course.color} /> : null}
      title={a.title}
      sub={`Due ${dateTime(a.due_at).replace(/^To/, 'to')}`}
      trailing={<Badge label={overdue ? 'Past due' : relative(a.due_at)} tone={overdue ? 'danger' : soon ? 'strong' : 'neutral'} />}
    />
  );
}

export function ExamRow({ e, onPress }: { e: Exam; onPress?: (() => void) | null }) {
  const seat = e.exam_seats?.[0]?.seat;
  return (
    <ListRow
      onPress={onPress === undefined ? () => router.push(`/course/${e.course_id}`) : (onPress ?? undefined)}
      leading={e.course?.code ? <CourseTag code={e.course.code} color={e.course.color} /> : null}
      title={e.title}
      sub={[`${dateTime(e.starts_at)}–${time(e.ends_at)}`, e.venue, seat && `Seat ${seat}`].filter(Boolean).join(', ')}
      trailing={<Badge label={relative(e.starts_at)} />}
    />
  );
}

/** The top of a course: its code as large as it goes, on its own colour. */
export function CourseCover({
  code,
  title,
  color,
  foot,
  children,
}: {
  code: string;
  title: string;
  color?: string | null;
  foot?: string;
  children?: React.ReactNode;
}) {
  const { bg, ink } = cover(color);
  return (
    <View style={[styles.cover, { backgroundColor: bg }]}>
      <Text
        allowFontScaling={false}
        numberOfLines={1}
        adjustsFontSizeToFit
        style={{ fontFamily: font.display, fontSize: 84, lineHeight: 88, color: ink }}>
        {code}
      </Text>
      <T color={ink} variant="label" style={{ fontSize: 18, lineHeight: 23 }}>
        {title}
      </T>
      {foot ? (
        <T color={ink} variant="small">
          {foot}
        </T>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 14 },
  time: { ...text.figure, width: 72 },
  struck: { textDecorationLine: 'line-through' },
  gap: { paddingLeft: 72 + space.md, paddingBottom: space.md },
  now: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 2 },
  cover: { borderRadius: 22, padding: space.xl, gap: 2 },
});
