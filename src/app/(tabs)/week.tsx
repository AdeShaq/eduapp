import { format } from 'date-fns';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AssignmentRow, ExamRow } from '@/components/items';
import { blocksFrom, Timeline } from '@/components/timeline';
import { Banner, Empty, Header, Icon, List, Screen, Section, Segmented, text } from '@/components/ui';
import { useMe } from '@/lib/auth';
import { useCachedQuery } from '@/lib/cache';
import { sessionsBetween, upcomingAssignments, upcomingExams } from '@/lib/data';
import { addDays, isoDate, isSameDay, weekDays, WEEKDAYS } from '@/lib/dates';
import { useNow } from '@/lib/useNow';
import { font, radius, space, usePalette } from '@/theme';

export default function Week() {
  const me = useMe();
  const p = usePalette();
  const now = useNow();
  const [view, setView] = useState<'classes' | 'exams'>('classes');
  const [anchor, setAnchor] = useState(() => new Date());
  const [selected, setSelected] = useState(() => new Date());
  const days = useMemo(() => weekDays(anchor), [anchor]);
  const from = days[0];
  const to = addDays(days[6], 1);

  const sessions = useCachedQuery(`week-${me.id}-${isoDate(from)}`, () => sessionsBetween(from, to));
  const assignments = useCachedQuery(`assignments-${me.id}`, () => upcomingAssignments());
  const exams = useCachedQuery(`exams-${me.id}`, () => upcomingExams());

  const onDay = <T extends { starts_at?: string; due_at?: string }>(rows: T[] | undefined, d: Date) =>
    (rows ?? []).filter((r) => isSameDay(new Date((r.starts_at ?? r.due_at)!), d));
  const dayClasses = onDay(sessions.data, selected);
  const dayExams = onDay(exams.data, selected);
  const dayDue = onDay(assignments.data, selected);

  const shift = (weeks: number) => {
    const next = addDays(anchor, weeks * 7);
    setAnchor(next);
    setSelected(weekDays(next)[0]);
  };
  const thisWeek = isSameDay(days[0], weekDays(new Date())[0]);

  return (
    <Screen refreshing={sessions.refreshing} onRefresh={sessions.refresh}>
      <Header title="Timetable" sub={view === 'classes' ? `${format(days[0], 'd MMM')} – ${format(days[6], 'd MMM yyyy')}` : 'Upcoming exams'} />
      <Segmented
        options={[
          { label: 'Classes', value: 'classes' },
          { label: 'Exams', value: 'exams' },
        ]}
        value={view}
        onChange={setView}
      />

      {view === 'exams' ? (
        exams.data?.length ? (
          <List>
            {exams.data.map((e) => (
              <ExamRow key={e.id} e={e} />
            ))}
          </List>
        ) : (
          <Empty icon="school-outline" title="No exams scheduled" body="Exams your lecturers schedule appear here with venue and seat" />
        )
      ) : (
        <>
          <View style={{ gap: space.md }}>
            <View style={styles.weekNav}>
              <Pressable accessibilityLabel="Previous week" onPress={() => shift(-1)} hitSlop={12} style={styles.navBtn}>
                <Icon name="chevron-back" color={p.text2} />
              </Pressable>
              {!thisWeek ? (
                <Pressable
                  onPress={() => {
                    setAnchor(new Date());
                    setSelected(new Date());
                  }}
                  hitSlop={8}>
                  <Text style={[text.small, { color: p.accent, fontFamily: font.medium }]}>Back to this week</Text>
                </Pressable>
              ) : (
                <Text style={[text.small, { color: p.muted }]}>This week</Text>
              )}
              <Pressable accessibilityLabel="Next week" onPress={() => shift(1)} hitSlop={12} style={styles.navBtn}>
                <Icon name="chevron-forward" color={p.text2} />
              </Pressable>
            </View>
            <View style={styles.strip}>
              {days.map((d, i) => {
                const on = isSameDay(d, selected);
                const today = isSameDay(d, new Date(now));
                const count = onDay(sessions.data, d).filter((s) => s.status !== 'cancelled').length;
                return (
                  <Pressable
                    key={d.toISOString()}
                    onPress={() => setSelected(d)}
                    accessibilityLabel={`${format(d, 'EEEE d MMMM')}, ${count} classes`}
                    accessibilityState={{ selected: on }}
                    style={[styles.day, on && { backgroundColor: p.surface, borderColor: p.line }]}>
                    <Text style={[text.meta, { color: on ? p.text2 : p.muted }]}>{WEEKDAYS[i]}</Text>
                    <Text
                      style={{
                        fontFamily: font.monoMedium,
                        fontSize: 17,
                        lineHeight: 22,
                        color: today ? p.accent : on ? p.text : p.text2,
                      }}>
                      {format(d, 'd')}
                    </Text>
                    <View style={styles.ticks}>
                      {Array.from({ length: Math.min(count, 4) }, (_, k) => (
                        <View key={k} style={[styles.tick, { backgroundColor: on ? p.text2 : p.muted }]} />
                      ))}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {sessions.offline && sessions.data ? <Banner>Offline. Showing the copy of this week saved on this phone</Banner> : null}

          <Section title={format(selected, 'EEEE d MMMM')}>
            {dayClasses.length || dayExams.length ? (
              <Timeline day={selected} blocks={blocksFrom(dayClasses, dayExams)} now={now} />
            ) : sessions.loading ? null : (
              <Empty icon="cafe-outline" title="No classes" />
            )}
          </Section>

          {dayDue.length ? (
            <Section title="Due that day">
              <List>
                {dayDue.map((a) => (
                  <AssignmentRow key={a.id} a={a} />
                ))}
              </List>
            </Section>
          ) : null}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  weekNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  navBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  strip: { flexDirection: 'row', gap: 4 },
  day: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: space.sm,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'transparent',
    gap: 2,
  },
  ticks: { flexDirection: 'row', gap: 2, height: 4, alignItems: 'center' },
  tick: { width: 4, height: 4, borderRadius: 1 },
});
