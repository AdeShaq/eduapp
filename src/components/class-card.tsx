import { differenceInCalendarDays } from 'date-fns';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { dateTime, dayLabel, time } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { placeOf } from '@/lib/link';
import type { ClassSession } from '@/lib/types';
import { useNow } from '@/lib/useNow';
import { cover, radius, space, usePalette } from '@/theme';

import { Source } from './expand';
import { groove, Sheen, stock } from './material';
import { dragging, EASE, LiveDot, Press, SPRING } from './motion';
import { Roll } from './roll';
import { Stamp } from './stamp';
import { T } from './ui';

export const KIND_LABEL = { lecture: 'Lecture', tutorial: 'Tutorial', lab: 'Lab', seminar: 'Seminar' } as const;

const span = (mins: number) => (mins < 60 ? `${mins} min` : `${Math.floor(mins / 60)} h${mins % 60 ? ` ${mins % 60} min` : ''}`);

/** What the clock on a card says: a caption and a value. */
function clock(start: number, end: number, now: number) {
  if (now >= end) return { caption: 'Class', value: 'Finished' };
  const live = now >= start;
  const mins = Math.max(1, Math.ceil(((live ? end : start) - now) / 60e3));
  if (live) return { caption: 'Ends in', value: span(mins) };
  if (mins < 12 * 60) return { caption: 'Starts in', value: span(mins) };
  const days = differenceInCalendarDays(start, now);
  return { caption: 'Starts', value: days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `${days} days` };
}

type CardClass = Pick<ClassSession, 'starts_at' | 'ends_at' | 'location' | 'status' | 'kind' | 'original_starts_at'> & {
  link?: string | null;
  course?: { code: string; title: string; color: string } | null;
};

const BASE = 272;

/** A class as a card in its course's colour. While the class runs, a bar fills across it. */
export function ClassCard({
  s,
  stamp,
  now,
  still,
  shift,
}: {
  s: CardClass;
  stamp?: ReactNode;
  now: number;
  still?: boolean;
  /** How far the card has been dragged, so the light on it moves. */
  shift?: SharedValue<number>;
}) {
  const p = usePalette();
  const { fontScale } = useWindowDimensions();
  const start = new Date(s.starts_at).getTime();
  const end = new Date(s.ends_at).getTime();
  const cancelled = s.status === 'cancelled';
  const live = !cancelled && now >= start && now < end;
  const { bg, ink } = cancelled ? { bg: p.surface, ink: p.text } : cover(s.course?.color);
  // A cancelled class is only ever cancelled, whoever was there.
  const mark = cancelled ? <Stamp label="Cancelled" color={p.danger} /> : stamp;
  const place = placeOf({ location: s.location, link: s.link ?? null });
  const { caption, value } = clock(start, end, now);

  const elapsed = live ? (now - start) / (end - start) : 0;
  const fill = useSharedValue(still ? elapsed : 0);
  useEffect(() => {
    fill.set(withDelay(300, withTiming(elapsed, { duration: 900, easing: EASE })));
  }, [elapsed, fill]);
  const fillStyle = useAnimatedStyle(() => ({ transform: [{ translateX: `${(fill.get() - 1) * 100}%` }] }));

  return (
    <View style={[styles.card, stock(bg), { height: BASE * Math.min(Math.max(fontScale, 1), 1.5) }]}>
      <Sheen shift={shift} />
      <View style={styles.between}>
        <T variant="heading" color={ink}>
          {s.course?.code}
        </T>
        <View style={styles.inline}>
          {live ? <LiveDot color={ink} size={9} /> : null}
          <T variant="heading" color={ink}>
            {live ? 'Now' : dayLabel(new Date(s.starts_at)) === 'Today' ? KIND_LABEL[s.kind] : dayLabel(new Date(s.starts_at))}
          </T>
        </View>
      </View>

      <View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
          <Roll value={time(s.starts_at)} size={92} color={ink} strike={cancelled} />
          <View style={{ paddingBottom: 13 }}>
            <Roll value={`– ${time(s.ends_at)}`} size={32} color={ink} />
          </View>
        </View>
        <T variant="label" color={ink} numberOfLines={2} style={{ fontSize: 18, lineHeight: 23 }}>
          {s.course?.title}
        </T>
      </View>

      <View style={[styles.panel, groove]}>
        {live ? (
          <View style={styles.bar}>
            <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: ink }, fillStyle]} />
          </View>
        ) : null}
        <View style={[styles.between, { alignItems: 'flex-end', gap: space.lg }]}>
          <View style={{ flex: 1 }}>
            <T variant="meta" color={ink}>
              {s.location || !s.link ? 'Room' : 'Where'}
            </T>
            <T variant="heading" color={ink} numberOfLines={1} style={place.length > 14 && { fontSize: 21 }}>
              {place || 'Not set'}
            </T>
          </View>
          {mark ? (
            <View style={{ width: cancelled ? 140 : 112 }} />
          ) : (
            <View>
              <T variant="meta" color={ink} style={{ textAlign: 'right' }}>
                {caption}
              </T>
              <Roll value={value} size={25} color={ink} />
            </View>
          )}
        </View>
      </View>
      <View pointerEvents="none" style={styles.stamp}>
        {mark}
      </View>
    </View>
  );
}

export const movedFrom = (s: ClassSession) =>
  s.status === 'rescheduled' && s.original_starts_at ? `Moved from ${dateTime(s.original_starts_at).replace(/^To/, 'to')}` : null;

const PEEK = 14;
const VISIBLE = 3;

function DeckCard({
  depth,
  count,
  onNext,
  href,
  data,
  label,
  children,
}: {
  depth: number;
  count: number;
  onNext: () => void;
  /** The page this card opens into. Without one, a tap brings up the next card. */
  href?: string;
  data?: unknown;
  label: string;
  children: (shift: SharedValue<number>) => ReactNode;
}) {
  const reduced = useReducedMotion();
  const top = depth === 0;
  const { width } = useWindowDimensions();
  const x = useSharedValue(0);
  const d = useSharedValue(depth + 1);
  useEffect(() => {
    d.set(reduced ? depth : withSpring(depth, SPRING));
  }, [d, depth, reduced]);

  const shift = useDerivedValue(() => Math.max(-1, Math.min(1, x.get() / 160)));

  const pan = usePanGesture({
    enabled: top && count > 1,
    activeOffsetX: [-12, 12],
    failOffsetY: [-12, 12],
    runOnJS: true,
    onUpdate: (e) => {
      dragging();
      x.set(e.translationX);
    },
    onDeactivate: (e) => {
      dragging();
      const thrown = Math.abs(e.translationX) > width * 0.24 || Math.abs(e.velocityX) > 700;
      // The card is let go where it is and slides back in underneath the others.
      if (thrown) {
        haptic.flick();
        onNext();
      }
      x.set(withSpring(0, { damping: 22, stiffness: 180 }));
    },
  });
  const style = useAnimatedStyle(() => ({
    opacity: d.get() > VISIBLE - 0.5 ? Math.max(0, VISIBLE - d.get()) * 2 : 1,
    transform: [{ translateX: x.get() }, { translateY: -d.get() * PEEK }, { rotate: `${x.get() / 26}deg` }, { scale: 1 - d.get() * 0.05 }],
  }));

  const dim = useAnimatedStyle(() => ({ opacity: Math.min(0.4, Math.max(0, d.get()) * 0.16) }));

  return (
    <Animated.View
      style={[top ? null : styles.under, { zIndex: count - depth, transformOrigin: 'top' }, style]}
      importantForAccessibility={top ? 'yes' : 'no-hide-descendants'}
      accessibilityElementsHidden={!top}
      pointerEvents={top ? 'auto' : 'none'}>
      <GestureDetector gesture={pan} touchAction="pan-y">
        <View>
          <Source href={href ?? ''} same data={data}>
            {(open) => (
              <Press onPress={href ? open : onNext} scaleTo={0.985} accessibilityRole="button" accessibilityLabel={label}>
                {children(shift)}
              </Press>
            )}
          </Source>
          {/* Further down the deck, less light. */}
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.dim, dim]} />
        </View>
      </GestureDetector>
    </Animated.View>
  );
}

/**
 * The classes still to come as a deck: flick the top card and it tucks in at
 * the back. The interaction is React Bits' Stack, rebuilt on native gestures.
 */
export function ClassDeck({
  sessions,
  hrefOf,
  ink,
}: {
  sessions: CardClass[];
  /** The page each card opens into. */
  hrefOf?: (i: number) => string;
  /** Colour of the times under the deck, when it isn't on the page colour. */
  ink?: string;
}) {
  const p = usePalette();
  const now = useNow(10_000);
  const [at, setAt] = useState(0);
  const n = sessions.length;
  const front = at % n;
  const behind = Math.min(n - 1, VISIBLE - 1);

  return (
    <View style={{ gap: space.md }}>
      <View style={{ paddingTop: behind * PEEK }}>
        {sessions.map((s, i) => (
          <DeckCard
            key={`${s.course?.code}${s.starts_at}`}
            depth={(i - front + n) % n}
            count={n}
            onNext={() => setAt(front + 1)}
            href={hrefOf?.(i)}
            data={s}
            label={`${s.course?.code} ${s.course?.title}, ${time(s.starts_at)}, ${s.location}`}>
            {(shift) => <ClassCard s={s} now={now} shift={shift} />}
          </DeckCard>
        ))}
      </View>
      {n > 1 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginLeft: -space.sm }}>
          {sessions.map((s, i) => (
            <Pressable
              key={`${s.course?.code}${s.starts_at}`}
              accessibilityRole="button"
              accessibilityLabel={`Show ${s.course?.code} at ${time(s.starts_at)}`}
              accessibilityState={{ selected: i === front }}
              onPress={() => {
                haptic.select();
                setAt(i);
              }}
              style={styles.jump}>
              <T
                variant="heading"
                color={ink ?? (i === front ? p.text : p.muted)}
                style={{ fontSize: 21, opacity: ink && i !== front ? 0.75 : 1 }}>
                {time(s.starts_at)}
              </T>
              <View style={[styles.jumpBar, { backgroundColor: i === front ? cover(s.course?.color).bg : 'transparent' }]} />
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.xl,
    padding: space.xl,
    paddingTop: space.lg,
    paddingBottom: space.md,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  inline: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  stamp: { position: 'absolute', right: space.lg, bottom: 14 },
  // A place pressed into the card for the two things to look up, with the same margin all round.
  panel: {
    marginHorizontal: -space.sm,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: 10,
    gap: 10,
    overflow: 'hidden',
  },
  bar: { position: 'absolute', left: 0, right: 0, top: 0, height: 4, overflow: 'hidden' },
  dim: { backgroundColor: '#000000', borderRadius: radius.xl },
  under: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  jump: { minHeight: 44, paddingHorizontal: space.sm, justifyContent: 'center' },
  jumpBar: { height: 4, borderRadius: 2 },
});
