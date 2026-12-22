import { format } from 'date-fns';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { FadeInLeft, FadeInRight, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { AssignmentRow, ExamRow } from '@/components/items';
import { EASE, SPRING } from '@/components/motion';
import { blocksFrom, Timeline } from '@/components/timeline';
import { Banner, Empty, Header, Icon, List, Screen, Section, Segmented, Skeleton, text } from '@/components/ui';
import { useMe } from '@/lib/auth';
import { useCachedQuery } from '@/lib/cache';
import { haptic } from '@/lib/haptics';
import { sessionsBetween, upcomingAssignments, upcomingExams } from '@/lib/data';
import { addDays, isoDate, isSameDay, weekDays, WEEKDAYS } from '@/lib/dates';
import { useNow } from '@/lib/useNow';
import { font, radius, solid, space, usePalette } from '@/theme';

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

  // Which way the day moved, so its timeline slides in from that side.
  const [forward, setForward] = useState(true);
  const go = (d: Date) => {
    if (isSameDay(d, selected)) return;
    haptic.select();
    setForward(d > selected);
    setSelected(d);
    setAnchor(d);
  };
  const shift = (weeks: number) => go(addDays(from, weeks * 7));

  const selectedIndex = days.findIndex((d) => isSameDay(d, selected));
  const [stripWidth, setStripWidth] = useState(0);
  const dayWidth = (stripWidth - 6 * 4) / 7;
  const at = useSharedValue(selectedIndex);
  useEffect(() => {
    at.set(withSpring(selectedIndex, SPRING));
  }, [at, selectedIndex]);
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: at.get() * (dayWidth + 4) }] }));

  const swipe = usePanGesture({
    runOnJS: true,
    activeOffsetX: [-24, 24],
    failOffsetY: [-14, 14],
    onDeactivate: (e) => {
      if (Math.abs(e.translationX) < 50 && Math.abs(e.velocityX) < 500) return;
      go(addDays(selected, e.translationX < 0 ? 1 : -1));
    },
  });
  const thisWeek = isSameDay(days[0], weekDays(new Date())[0]);

  return (
    <Screen refreshing={sessions.refreshing} onRefresh={sessions.refresh}>
      <Header
        title="Timetable"
        sub={view === 'classes' ? `${format(days[0], 'd MMM')} – ${format(days[6], 'd MMM yyyy')}` : 'Upcoming exams'}
      />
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
                <Pressable onPress={() => go(new Date())} hitSlop={8}>
                  <Text style={[text.small, { color: p.accent, fontFamily: font.medium }]}>Back to this week</Text>
                </Pressable>
              ) : (
                <Text style={[text.small, { color: p.muted, fontFamily: font.medium }]}>This week</Text>
              )}
              <Pressable accessibilityLabel="Next week" onPress={() => shift(1)} hitSlop={12} style={styles.navBtn}>
                <Icon name="chevron-forward" color={p.text2} />
              </Pressable>
            </View>
            <View style={styles.strip} onLayout={(e) => setStripWidth(e.nativeEvent.layout.width)}>
              {stripWidth ? <Animated.View style={[styles.thumb, { width: dayWidth, backgroundColor: p.primary }, thumb]} /> : null}
              {days.map((d, i) => {
                const on = isSameDay(d, selected);
                const today = isSameDay(d, new Date(now));
                const held = onDay(sessions.data, d).filter((s) => s.status !== 'cancelled');
                const count = held.length;
                return (
                  <Pressable
                    key={d.toISOString()}
                    onPress={() => go(d)}
                    accessibilityLabel={`${format(d, 'EEEE d MMMM')}, ${count} classes`}
                    accessibilityState={{ selected: on }}
                    style={styles.day}>
                    <Text style={[text.meta, { color: on ? p.onPrimary : p.muted, fontFamily: font.medium }]}>{WEEKDAYS[i]}</Text>
                    <Text
                      style={{
                        fontFamily: font.displayBold,
                        fontSize: 20,
                        lineHeight: 26,
                        color: on ? p.onPrimary : today ? p.nowInk : p.text,
                      }}>
                      {format(d, 'd')}
                    </Text>
                    <View style={styles.ticks}>
                      {Array.from({ length: Math.min(count, 4) }, (_, k) => (
                        <View
                          key={k}
                          style={[
                            styles.tick,
                            { backgroundColor: solid(held[k]?.course?.color), borderColor: on ? p.onPrimary : 'transparent' },
                          ]}
                        />
                      ))}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {sessions.offline && sessions.data ? <Banner>Offline. Showing the copy of this week saved on this phone</Banner> : null}

          <GestureDetector gesture={swipe} touchAction="pan-y">
            <View style={{ minHeight: 320 }}>
              <Animated.View key={isoDate(selected)} entering={(forward ? FadeInRight : FadeInLeft).duration(300).easing(EASE)}>
                <Section title={format(selected, 'EEEE d MMMM')}>
                  {dayClasses.length || dayExams.length ? (
                    <Timeline day={selected} blocks={blocksFrom(dayClasses, dayExams)} now={now} />
                  ) : sessions.loading ? (
                    <Skeleton />
                  ) : (
                    <Empty icon="cafe-outline" title="Nothing on this day" body="Swipe left or right to see other days" />
                  )}
                </Section>
              </Animated.View>
            </View>
          </GestureDetector>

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
  thumb: { position: 'absolute', top: 0, bottom: 0, left: 0, borderRadius: radius.md },
  day: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: space.sm,
    borderRadius: radius.md,
    gap: 2,
  },
  ticks: { flexDirection: 'row', gap: 2, height: 8, alignItems: 'center' },
  tick: { width: 8, height: 8, borderRadius: 4, borderWidth: 1 },
});
