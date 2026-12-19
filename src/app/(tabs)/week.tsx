import { format } from 'date-fns';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AssignmentRow, ExamRow, SessionCard } from '@/components/items';
import { Banner, Empty, Ionicons, Row, Screen, Section, Segmented, T } from '@/components/ui';
import { useMe } from '@/lib/auth';
import { useCachedQuery } from '@/lib/cache';
import { sessionsBetween, upcomingAssignments, upcomingExams } from '@/lib/data';
import { addDays, isSameDay, isoDate, weekDays, WEEKDAYS } from '@/lib/dates';
import { radius, space, usePalette } from '@/theme';

export default function Week() {
  const me = useMe();
  const p = usePalette();
  const [view, setView] = useState<'classes' | 'exams'>('classes');
  const [anchor, setAnchor] = useState(() => new Date());
  const [selected, setSelected] = useState(() => new Date());
  const days = useMemo(() => weekDays(anchor), [anchor]);
  const from = days[0];
  const to = addDays(days[6], 1);

  const sessions = useCachedQuery(`week-${me.id}-${isoDate(from)}`, () => sessionsBetween(from, to));
  const assignments = useCachedQuery(`assignments-${me.id}`, () => upcomingAssignments());
  const exams = useCachedQuery(`exams-${me.id}`, () => upcomingExams());

  const dayItems = (sessions.data ?? []).filter((s) => isSameDay(new Date(s.starts_at), selected));
  const dayDue = (assignments.data ?? []).filter((a) => isSameDay(new Date(a.due_at), selected));
  const dayExams = (exams.data ?? []).filter((e) => isSameDay(new Date(e.starts_at), selected));

  const shift = (weeks: number) => {
    const next = addDays(anchor, weeks * 7);
    setAnchor(next);
    setSelected(weekDays(next)[0]);
  };

  return (
    <Screen refreshing={sessions.refreshing} onRefresh={sessions.refresh}>
      <T variant="title">Timetable</T>
      <Segmented
        options={[
          { label: 'Classes', value: 'classes' },
          { label: 'Exams', value: 'exams' },
        ]}
        value={view}
        onChange={setView}
      />

      {view === 'exams' ? (
        <Section title="Exam timetable">
          {exams.data?.length ? (
            exams.data.map((e) => <ExamRow key={e.id} e={e} />)
          ) : (
            <Empty icon="school-outline" title="No exams scheduled" body="Exams your lecturers schedule will appear here." />
          )}
        </Section>
      ) : (
        <>
          <View style={{ gap: space.md }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Pressable accessibilityLabel="Previous week" onPress={() => shift(-1)} hitSlop={12}>
                <Ionicons name="chevron-back" size={22} color={p.text} />
              </Pressable>
              <Pressable
                onPress={() => {
                  setAnchor(new Date());
                  setSelected(new Date());
                }}>
                <T variant="label">
                  {format(days[0], 'd MMM')} – {format(days[6], 'd MMM yyyy')}
                </T>
              </Pressable>
              <Pressable accessibilityLabel="Next week" onPress={() => shift(1)} hitSlop={12}>
                <Ionicons name="chevron-forward" size={22} color={p.text} />
              </Pressable>
            </Row>
            <View style={styles.strip}>
              {days.map((d, i) => {
                const on = isSameDay(d, selected);
                const today = isSameDay(d, new Date());
                const has = (sessions.data ?? []).some((s) => isSameDay(new Date(s.starts_at), d) && s.status !== 'cancelled');
                return (
                  <Pressable
                    key={d.toISOString()}
                    onPress={() => setSelected(d)}
                    accessibilityLabel={format(d, 'EEEE d MMMM')}
                    style={[
                      styles.day,
                      { backgroundColor: on ? p.accent : p.card, borderColor: today && !on ? p.accent : p.line },
                    ]}>
                    <T variant="small" color={on ? p.accentText : p.muted}>
                      {WEEKDAYS[i]}
                    </T>
                    <T variant="label" color={on ? p.accentText : p.text}>
                      {format(d, 'd')}
                    </T>
                    <View style={[styles.dot, { backgroundColor: has ? (on ? p.accentText : p.accent) : 'transparent' }]} />
                  </Pressable>
                );
              })}
            </View>
          </View>

          {sessions.offline && sessions.data ? <Banner>Offline. Showing your last saved copy of this week.</Banner> : null}

          <Section title={format(selected, 'EEEE d MMMM')}>
            {dayExams.map((e) => (
              <ExamRow key={e.id} e={e} />
            ))}
            {dayItems.map((s) => (
              <SessionCard key={s.id} s={s} />
            ))}
            {dayDue.map((a) => (
              <AssignmentRow key={a.id} a={a} />
            ))}
            {!dayItems.length && !dayDue.length && !dayExams.length && !sessions.loading ? (
              <Empty icon="cafe-outline" title="Nothing on" />
            ) : null}
          </Section>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  strip: { flexDirection: 'row', gap: space.xs },
  day: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: space.sm,
    borderRadius: radius.sm,
    borderWidth: 1,
    gap: 2,
  },
  dot: { width: 5, height: 5, borderRadius: 3 },
});
