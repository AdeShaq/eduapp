import { format } from 'date-fns';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { dateTime, dayLabel, relative, time } from '@/lib/dates';
import type { Assignment, ClassSession, Exam } from '@/lib/types';
import { useNow } from '@/lib/useNow';
import { font, radius, space, usePalette } from '@/theme';

import { Badge, Button, CourseDot, Icon, ListRow, T, text } from './ui';

const KIND_LABEL = { lecture: 'Lecture', tutorial: 'Tutorial', lab: 'Lab', seminar: 'Seminar' } as const;

function countdown(startMs: number, endMs: number, now: number) {
  if (now >= startMs) return `Now · ends ${time(new Date(endMs).toISOString())}`;
  const mins = Math.round((startMs - now) / 60e3);
  if (mins < 60) return `In ${mins} min`;
  const h = Math.floor(mins / 60);
  if (h < 24) return `In ${h} h ${mins % 60} min`;
  return dayLabel(new Date(startMs));
}

/** The next class, set large like a departure board: time, course, room, countdown. */
export function NextClassBoard({ s, onCheckIn }: { s: ClassSession; onCheckIn?: () => void }) {
  const p = usePalette();
  const now = useNow();
  const start = new Date(s.starts_at).getTime();
  const end = new Date(s.ends_at).getTime();
  const live = now >= start;
  return (
    <Pressable onPress={() => router.push(`/session/${s.id}`)} style={({ pressed }) => pressed && { opacity: 0.8 }}>
      <View style={[styles.board, { backgroundColor: p.surface, borderColor: p.line }]}>
        <View style={styles.boardTop}>
          <T variant="small" tone="secondary">
            {live ? 'Happening now' : 'Next class'}
          </T>
          <Text style={[text.meta, { color: p.accent, fontFamily: font.monoMedium }]}>{countdown(start, end, now)}</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.sm }}>
          <T variant="figure">{time(s.starts_at)}</T>
          <Text style={[text.meta, { color: p.muted, fontSize: 15 }]}>–{time(s.ends_at)}</Text>
        </View>
        <View style={{ gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <CourseDot color={s.course?.color} />
            <Text style={[text.label, { color: p.text, fontFamily: font.monoMedium }]}>{s.course?.code}</Text>
            <T variant="small" tone="muted">
              {KIND_LABEL[s.kind]}
            </T>
          </View>
          <T variant="heading" numberOfLines={2}>
            {s.course?.title}
          </T>
        </View>
        <View style={[styles.boardFoot, { borderTopColor: p.line }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
            <Icon name="location-outline" size={16} />
            <T variant="small" tone="secondary" numberOfLines={1}>
              {s.location || 'Room not set'}
            </T>
          </View>
          {onCheckIn ? <Button title="Check in" kind="secondary" icon="qr-code-outline" onPress={onCheckIn} style={{ minHeight: 36 }} /> : null}
        </View>
        {s.status === 'rescheduled' && s.original_starts_at ? (
          <T variant="small" color={p.warn}>
            Moved from {dateTime(s.original_starts_at)}
          </T>
        ) : null}
      </View>
    </Pressable>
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

export function AssignmentRow({ a, onPress }: { a: Assignment; onPress?: () => void }) {
  const p = usePalette();
  const now = useNow();
  const due = new Date(a.due_at).getTime();
  const overdue = due < now;
  const soon = !overdue && due - now < 48 * 3600e3;
  return (
    <ListRow
      onPress={onPress ?? (() => router.push(`/course/${a.course_id}`))}
      leading={<CourseDot color={a.course?.color} />}
      title={a.title}
      sub={`${a.course?.code ? `${a.course.code} · ` : ''}Due ${dateTime(a.due_at)}`}
      trailing={
        <Text style={[text.meta, { color: overdue ? p.danger : soon ? p.warn : p.muted }]}>
          {overdue ? 'Past due' : relative(a.due_at)}
        </Text>
      }
    />
  );
}

export function ExamRow({ e, onPress }: { e: Exam; onPress?: () => void }) {
  const p = usePalette();
  const seat = e.exam_seats?.[0]?.seat;
  const where = [e.venue, seat && `Seat ${seat}`].filter(Boolean).join(' · ');
  return (
    <ListRow
      onPress={onPress ?? (() => router.push(`/course/${e.course_id}`))}
      leading={<CourseDot color={e.course?.color} />}
      title={`${e.course?.code ? `${e.course.code} · ` : ''}${e.title}`}
      sub={`${dateTime(e.starts_at)}–${time(e.ends_at)}${where ? ` · ${where}` : ''}`}
      trailing={<Text style={[text.meta, { color: p.muted }]}>{relative(e.starts_at)}</Text>}
    />
  );
}

const styles = StyleSheet.create({
  board: { borderRadius: radius.xl, borderWidth: StyleSheet.hairlineWidth, padding: space.xl, gap: space.md },
  boardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  boardFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: space.md,
    minHeight: 48,
  },
});
