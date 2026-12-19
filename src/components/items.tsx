import { router } from 'expo-router';
import { View } from 'react-native';

import { timeRange, dateTime, relative, time } from '@/lib/dates';
import type { Assignment, ClassSession, Exam } from '@/lib/types';
import { useNow } from '@/lib/useNow';
import { space, usePalette } from '@/theme';

import { Badge, Card, Ionicons, Row, T } from './ui';

const KIND_LABEL = { lecture: 'Lecture', tutorial: 'Tutorial', lab: 'Lab', seminar: 'Seminar' } as const;

export function SessionCard({ s, showDate }: { s: ClassSession; showDate?: boolean }) {
  const p = usePalette();
  const cancelled = s.status === 'cancelled';
  return (
    <Card stripe={s.course?.color ?? p.accent} onPress={() => router.push(`/session/${s.id}`)}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T variant="label" muted style={cancelled && { textDecorationLine: 'line-through' }}>
          {showDate ? dateTime(s.starts_at) : timeRange(s.starts_at, s.ends_at)}
        </T>
        {cancelled ? (
          <Badge label="Cancelled" tone="danger" />
        ) : s.status === 'rescheduled' ? (
          <Badge label="Moved" tone="warn" />
        ) : (
          <T variant="small" muted>
            {KIND_LABEL[s.kind]}
          </T>
        )}
      </Row>
      <T variant="heading" style={cancelled && { color: p.muted }}>
        {s.course?.code} · {s.course?.title}
      </T>
      {s.location ? (
        <Row style={{ gap: space.xs }}>
          <Ionicons name="location-outline" size={14} color={p.muted} />
          <T variant="small" muted>
            {s.location}
          </T>
        </Row>
      ) : null}
      {s.note ? (
        <T variant="small" color={cancelled ? p.danger : p.warn}>
          {s.note}
        </T>
      ) : null}
    </Card>
  );
}

export function AssignmentRow({ a, onPress }: { a: Assignment; onPress?: () => void }) {
  const p = usePalette();
  const now = useNow();
  const due = new Date(a.due_at).getTime();
  const overdue = due < now;
  const soon = !overdue && due - now < 48 * 3600e3;
  return (
    <Card stripe={a.course?.color} onPress={onPress ?? (() => router.push(`/course/${a.course_id}`))}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T variant="small" muted>
          {a.course?.code ?? 'Assignment'}
        </T>
        <Badge label={overdue ? 'Past due' : relative(a.due_at)} tone={overdue ? 'danger' : soon ? 'warn' : 'neutral'} />
      </Row>
      <T variant="label">{a.title}</T>
      <T variant="small" muted>
        Due {dateTime(a.due_at)}
      </T>
      {a.description ? (
        <T variant="small" numberOfLines={3} color={p.text}>
          {a.description}
        </T>
      ) : null}
    </Card>
  );
}

export function ExamRow({ e, onPress }: { e: Exam; onPress?: () => void }) {
  const p = usePalette();
  const seat = e.exam_seats?.[0]?.seat;
  return (
    <Card stripe={e.course?.color} onPress={onPress ?? (() => router.push(`/course/${e.course_id}`))}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T variant="small" muted>
          {e.course?.code} · {e.title}
        </T>
        <Badge label={relative(e.starts_at)} tone="accent" />
      </Row>
      <T variant="label">
        {dateTime(e.starts_at)}–{time(e.ends_at)}
      </T>
      <View style={{ gap: 2 }}>
        {e.venue ? (
          <T variant="small" muted>
            {e.venue}
            {seat ? ` · Seat ${seat}` : ''}
          </T>
        ) : null}
        {e.instructions ? (
          <T variant="small" color={p.text} numberOfLines={3}>
            {e.instructions}
          </T>
        ) : null}
      </View>
    </Card>
  );
}
