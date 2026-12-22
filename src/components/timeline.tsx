import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, useColorScheme, View } from 'react-native';

import { isSameDay, startOfDay, time } from '@/lib/dates';
import type { ClassSession, Exam } from '@/lib/types';
import { font, radius, tint, usePalette } from '@/theme';

import { Badge, text } from './ui';

const HOUR = 56;
const GUTTER = 44;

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
          <Text style={[text.meta, styles.hourLabel, { color: p.muted }]}>{String(h).padStart(2, '0')}:00</Text>
          <View style={[styles.hourLine, { backgroundColor: p.line }]} />
        </View>
      ))}

      <View style={styles.lane}>
        {blocks.map((b) => {
          const pos = lanes.get(b.id)!;
          const top = y(hoursOf(b.start, day));
          const height = Math.max(36, y(hoursOf(b.end, day)) - top - 4);
          const cancelled = b.status === 'cancelled';
          const compact = height < 64;
          return (
            <Pressable
              key={b.id}
              onPress={() => router.push(b.href as never)}
              accessibilityLabel={`${b.code} ${b.title}, ${time(new Date(b.start).toISOString())}${cancelled ? ', cancelled' : ''}`}
              style={({ pressed }) => [
                styles.block,
                {
                  top,
                  height,
                  left: `${(pos.lane / pos.lanes) * 100}%`,
                  width: `${100 / pos.lanes}%`,
                  opacity: pressed ? 0.75 : 1,
                },
              ]}>
              {/* The tint is translucent, so an opaque backing keeps hour lines out of the text. */}
              <View style={[styles.blockBack, { backgroundColor: p.bg }]}>
                <View
                  style={[
                    styles.blockInner,
                    {
                      backgroundColor: cancelled ? p.raised : tint(b.color, dark ? 0.22 : 0.12),
                      borderLeftColor: cancelled ? p.muted : b.color,
                    },
                  ]}>
                  <View style={styles.blockTop}>
                    <Text style={[text.meta, { color: p.text2, flexShrink: 1 }]} numberOfLines={1}>
                      {time(new Date(b.start).toISOString())}–{time(new Date(b.end).toISOString())}
                      {compact && b.location ? `  ${b.location}` : ''}
                    </Text>
                    {cancelled ? (
                      <Badge label="Cancelled" tone="danger" />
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
                      { color: cancelled ? p.muted : p.text },
                      cancelled && { textDecorationLine: 'line-through' },
                    ]}>
                    <Text style={{ fontFamily: font.monoMedium }}>{b.code} </Text>
                    {b.title}
                  </Text>
                  {!compact && b.location ? (
                    <Text style={[text.small, { color: p.text2 }]} numberOfLines={1}>
                      {b.location}
                    </Text>
                  ) : null}
                </View>
              </View>
            </Pressable>
          );
        })}
      </View>

      {showNow ? (
        <View pointerEvents="none" style={[styles.now, { top: y(nowH) - 4 }]}>
          <View style={[styles.nowDot, { backgroundColor: p.accent }]} />
          <View style={[styles.nowLine, { backgroundColor: p.accent }]} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  hourRow: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center', height: 16, marginTop: -8 },
  hourLabel: { width: GUTTER },
  hourLine: { flex: 1, height: StyleSheet.hairlineWidth },
  lane: { position: 'absolute', top: 0, bottom: 0, left: GUTTER + 4, right: 0 },
  block: { position: 'absolute', paddingRight: 4 },
  blockBack: { flex: 1, borderRadius: radius.md - 2 },
  blockInner: {
    flex: 1,
    borderRadius: radius.md - 2,
    borderLeftWidth: 3,
    paddingVertical: 6,
    paddingHorizontal: 10,
    gap: 2,
    overflow: 'hidden',
  },
  blockTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  now: { position: 'absolute', left: GUTTER - 4, right: 0, height: 8, flexDirection: 'row', alignItems: 'center' },
  nowDot: { width: 8, height: 8, borderRadius: 4 },
  nowLine: { flex: 1, height: 1.5 },
});
