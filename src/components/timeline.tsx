import { router } from 'expo-router';
import { StyleSheet, Text, useColorScheme, View } from 'react-native';
import Animated, { FadeInLeft } from 'react-native-reanimated';

import { isSameDay, startOfDay, time } from '@/lib/dates';
import type { ClassSession, Exam } from '@/lib/types';
import { font, radius, solid, tint, usePalette } from '@/theme';

import { EASE, LiveDot, Press } from './motion';
import { Badge, text } from './ui';

const HOUR = 64;
const GUTTER = 48;

type Block = {
  id: string;
  start: number;
  end: number;
  code: string;
  title: string;
  location: string;
  color: string;
  status: 'scheduled' | 'cancelled' | 'rescheduled' | 'exam';
  href: string;
};

export function blocksFrom(sessions: ClassSession[], exams: Exam[] = []): Block[] {
  return [
    ...sessions.map<Block>((s) => ({
      id: s.id,
      start: new Date(s.starts_at).getTime(),
      end: new Date(s.ends_at).getTime(),
      code: s.course?.code ?? '',
      title: s.course?.title ?? '',
      location: s.location,
      color: s.course?.color ?? '#737373',
      status: s.status,
      href: `/session/${s.id}`,
    })),
    ...exams.map<Block>((e) => ({
      id: e.id,
      start: new Date(e.starts_at).getTime(),
      end: new Date(e.ends_at).getTime(),
      code: e.course?.code ?? '',
      title: e.title,
      location: e.venue,
      color: e.course?.color ?? '#737373',
      status: 'exam',
      href: `/course/${e.course_id}`,
    })),
  ].sort((a, b) => a.start - b.start);
}

const hoursOf = (ms: number, day: Date) => (ms - day.getTime()) / 3600e3;

/** Places overlapping blocks side by side: lane index and lane count per block. */
function layout(blocks: Block[]) {
  const out = new Map<string, { lane: number; lanes: number }>();
  let cluster: Block[] = [];
  let laneEnds: number[] = [];
  let clusterEnd = -Infinity;
  const flush = () => {
    cluster.forEach((b) => out.set(b.id, { ...out.get(b.id)!, lanes: laneEnds.length }));
    cluster = [];
    laneEnds = [];
  };
  for (const b of blocks) {
    if (b.start >= clusterEnd) {
      flush();
      clusterEnd = -Infinity;
    }
    let lane = laneEnds.findIndex((end) => end <= b.start);
    if (lane === -1) lane = laneEnds.push(b.end) - 1;
    else laneEnds[lane] = b.end;
    out.set(b.id, { lane, lanes: 1 });
    cluster.push(b);
    clusterEnd = Math.max(clusterEnd, b.end);
  }
  flush();
  return out;
}

/**
 * One day as a vertical timeline: hours down the left, each class a block
 * sized to its length, gaps left visible, and a line marking now.
 */
export function Timeline({ day: date, blocks, now }: { day: Date; blocks: Block[]; now: number }) {
  const day = startOfDay(date);
  const p = usePalette();
  const dark = useColorScheme() === 'dark';
  const startHour = Math.min(8, ...blocks.map((b) => Math.floor(hoursOf(b.start, day))));
  const endHour = Math.max(18, ...blocks.map((b) => Math.ceil(hoursOf(b.end, day))));
  const hours = Array.from({ length: endHour - startHour + 1 }, (_, i) => startHour + i);
  const lanes = layout(blocks);
  const nowH = hoursOf(now, day);
  const showNow = isSameDay(new Date(now), day) && nowH >= startHour && nowH <= endHour;
  const y = (h: number) => (h - startHour) * HOUR;

  return (
    <View style={{ height: y(endHour) + 8, marginTop: 8 }}>
      {hours.map((h) => (
        <View key={h} style={[styles.hourRow, { top: y(h) }]}>
          <Text style={[text.meta, styles.hourLabel, { color: p.muted, fontFamily: font.medium }]}>{String(h).padStart(2, '0')}:00</Text>
          <View style={[styles.hourLine, { backgroundColor: p.line }]} />
        </View>
      ))}

      {/* Under the blocks, so it never strikes through a class name. */}
      {showNow ? (
        <View pointerEvents="none" style={[styles.now, { top: y(nowH) - 10 }]}>
          <View style={[styles.nowTag, { backgroundColor: p.now }]}>
            <Text allowFontScaling={false} style={[text.meta, { color: '#14162B', fontFamily: font.semibold }]}>
              {time(new Date(now).toISOString())}
            </Text>
          </View>
          <View style={[styles.nowLine, { backgroundColor: p.now }]} />
        </View>
      ) : null}

      <View style={styles.lane}>
        {blocks.map((b, i) => {
          const pos = lanes.get(b.id)!;
          const top = y(hoursOf(b.start, day));
          const height = Math.max(40, y(hoursOf(b.end, day)) - top - 4);
          const cancelled = b.status === 'cancelled';
          const live = !cancelled && now >= b.start && now < b.end;
          const past = now >= b.end;
          const compact = height < 72;
          const ink = live ? '#FFFFFF' : cancelled ? p.muted : p.text;
          const soft = live ? 'rgba(255, 255, 255, 0.86)' : p.text2;
          return (
            <Animated.View
              key={b.id}
              entering={FadeInLeft.duration(380)
                .delay(120 + i * 70)
                .easing(EASE)}
              style={[styles.block, { top, height, left: `${(pos.lane / pos.lanes) * 100}%`, width: `${100 / pos.lanes}%` }]}>
              <Press
                onPress={() => router.push(b.href as never)}
                accessibilityRole="button"
                accessibilityLabel={`${b.code} ${b.title}, ${time(new Date(b.start).toISOString())}${cancelled ? ', cancelled' : live ? ', happening now' : ''}`}
                containerStyle={{ flex: 1 }}
                // The tint is translucent, so an opaque backing keeps hour lines out of the text.
                style={[styles.blockBack, { backgroundColor: p.bg }]}>
                <View
                  style={[
                    styles.blockInner,
                    { backgroundColor: live ? solid(b.color) : cancelled ? p.raised : tint(b.color, dark ? 0.32 : 0.17) },
                    past && !cancelled && { opacity: 0.7 },
                  ]}>
                  {live ? null : <View style={[styles.spine, { backgroundColor: cancelled ? p.muted : b.color }]} />}
                  <View style={styles.blockTop}>
                    <Text
                      style={[text.small, { color: soft, flexShrink: 1, fontFamily: font.medium, fontVariant: ['tabular-nums'] }]}
                      numberOfLines={1}>
                      {time(new Date(b.start).toISOString())}–{time(new Date(b.end).toISOString())}
                      {compact && b.location ? `  ${b.location}` : ''}
                    </Text>
                    {cancelled ? (
                      <Badge label="Cancelled" tone="danger" />
                    ) : live ? (
                      <LiveDot color="#FFFFFF" />
                    ) : b.status === 'rescheduled' ? (
                      <Badge label="Moved" tone="warn" />
                    ) : b.status === 'exam' ? (
                      <Badge label="Exam" tone="accent" />
                    ) : null}
                  </View>
                  <Text
                    numberOfLines={compact ? 1 : 2}
                    style={[
                      text.label,
                      { color: ink, fontSize: 15, fontFamily: font.semibold },
                      cancelled && { textDecorationLine: 'line-through' },
                    ]}>
                    {[b.code, b.title].filter(Boolean).join(' ')}
                  </Text>
                  {!compact && b.location ? (
                    <Text style={[text.small, { color: soft }]} numberOfLines={1}>
                      {b.location}
                    </Text>
                  ) : null}
                </View>
              </Press>
            </Animated.View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hourRow: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center', height: 16, marginTop: -8 },
  hourLabel: { width: GUTTER },
  hourLine: { flex: 1, height: StyleSheet.hairlineWidth },
  lane: { position: 'absolute', top: 0, bottom: 0, left: GUTTER + 4, right: 0 },
  block: { position: 'absolute', paddingRight: 4 },
  blockBack: { flex: 1, borderRadius: radius.md },
  blockInner: { flex: 1, borderRadius: radius.md, paddingVertical: 7, paddingLeft: 16, paddingRight: 10, gap: 1, overflow: 'hidden' },
  spine: { position: 'absolute', left: 6, top: 8, bottom: 8, width: 3, borderRadius: 2 },
  blockTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  now: { position: 'absolute', left: -2, right: 0, height: 20, flexDirection: 'row', alignItems: 'center' },
  nowTag: { width: GUTTER, height: 20, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  nowLine: { flex: 1, height: 2, borderRadius: 1 },
});
