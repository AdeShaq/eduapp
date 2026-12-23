import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture, useTapGesture, useSimultaneousGestures } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { haptic } from '@/lib/haptics';
import { space, useDark, usePalette } from '@/theme';

import { stock, useWell } from './material';
import { SPRING } from './motion';
import { Roll } from './roll';
import { T } from './ui';

const STOPS = [0, 10, 15, 30, 60];
const KNOB = 36;

/**
 * How long before class to be reminded. The knob clicks from stop to stop and
 * stretches a little past either end, after React Bits' ElasticSlider.
 */
export function ReminderSlider({ value, onChange }: { value: number; onChange: (minutes: number) => void }) {
  const p = usePalette();
  const dark = useDark();
  const well = useWell();
  const [width, setWidth] = useState(0);
  const saved = Math.max(0, STOPS.indexOf(value));
  const [stop, setStop] = useState(saved);
  const [base, setBase] = useState(saved);
  if (base !== saved) {
    setBase(saved);
    setStop(saved);
  }
  const step = Math.max(0, width - KNOB) / (STOPS.length - 1);
  const x = useSharedValue(0);
  useEffect(() => {
    x.set(withSpring(stop * step, SPRING));
  }, [step, stop, x]);

  const nearest = (px: number) => Math.min(STOPS.length - 1, Math.max(0, Math.round((px - KNOB / 2) / (step || 1))));
  const settle = (i: number) => {
    x.set(withSpring(i * step, SPRING));
    setStop(i);
    if (STOPS[i] !== value) onChange(STOPS[i]);
  };
  const pan = usePanGesture({
    runOnJS: true,
    activeOffsetX: [-6, 6],
    failOffsetY: [-12, 12],
    onUpdate: (e) => {
      const at = e.x - KNOB / 2;
      const end = step * (STOPS.length - 1);
      x.set(at < 0 ? at * 0.18 : at > end ? end + (at - end) * 0.18 : at);
      const i = nearest(e.x);
      if (i !== stop) {
        haptic.select();
        setStop(i);
      }
    },
    onDeactivate: (e) => settle(nearest(e.x)),
  });
  const tap = useTapGesture({
    runOnJS: true,
    onDeactivate: (e) => {
      haptic.select();
      settle(nearest(e.x));
    },
  });
  const gesture = useSimultaneousGestures(pan, tap);

  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  const fill = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() - width + KNOB / 2 }] }));
  const label = STOPS[stop] === 0 ? 'Off' : STOPS[stop] === 60 ? '1 hour' : `${STOPS[stop]} min`;

  return (
    <View style={{ gap: space.md }}>
      <View style={styles.head}>
        <T variant="label" style={{ flex: 1 }}>
          Remind me before class
        </T>
        <Roll value={label} size={30} color={p.text} />
      </View>
      <GestureDetector gesture={gesture} touchAction="pan-y">
        <View
          onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel="Remind me before class"
          accessibilityValue={{ text: label }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) =>
            settle(Math.min(STOPS.length - 1, Math.max(0, stop + (e.nativeEvent.actionName === 'increment' ? 1 : -1))))
          }
          style={styles.hit}>
          <View style={[styles.track, well]}>
            <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: p.text }, fill]} />
          </View>
          {STOPS.map((m, i) => (
            <View key={m} style={[styles.stop, { left: i * step + KNOB / 2 - 3, backgroundColor: i < stop ? p.bg : p.muted }]} />
          ))}
          <Animated.View style={[styles.knob, stock(dark ? '#F5F5F2' : '#FFFFFF', 'high'), knob]}>
            <View style={styles.grip} />
          </Animated.View>
        </View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center' },
  hit: { height: 48, justifyContent: 'center' },
  track: { height: 14, borderRadius: 7, overflow: 'hidden' },
  stop: { position: 'absolute', top: 21, width: 6, height: 6, borderRadius: 3 },
  knob: {
    position: 'absolute',
    left: 0,
    top: 6,
    width: KNOB,
    height: KNOB,
    borderRadius: KNOB / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grip: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#FF5B1F' },
});
