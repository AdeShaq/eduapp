import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';

import { haptic } from '@/lib/haptics';
import { COURSE_COLORS, font, radius } from '@/theme';

import { EASE } from './motion';

/** A rubber stamp on a class card: present, moved, cancelled. It comes down once, when `land` is set. */
export function Stamp({
  label,
  detail,
  color,
  land,
  delay = 250,
}: {
  label: string;
  detail?: string;
  color: string;
  land?: boolean;
  delay?: number;
}) {
  const reduced = useReducedMotion();
  const t = useSharedValue(land && !reduced ? 0 : 1);
  useEffect(() => {
    if (!land) return;
    if (!reduced) t.set(withDelay(delay, withSpring(1, { damping: 15, stiffness: 320, mass: 0.7 })));
    // Felt as it hits the card, a moment after it starts to fall.
    const hit = setTimeout(haptic.stamp, delay + 70);
    return () => clearTimeout(hit);
  }, [delay, land, reduced, t]);
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, t.get() * 3),
    transform: [{ rotate: `${-7 - (1 - t.get()) * 10}deg` }, { scale: 2.1 - t.get() * 1.1 }],
  }));
  return (
    <Animated.View style={[styles.stamp, { borderColor: color }, style]}>
      <Text allowFontScaling={false} style={[styles.label, { color }]}>
        {label.toUpperCase()}
      </Text>
      {detail ? (
        <Text allowFontScaling={false} style={[styles.detail, { color }]}>
          {detail}
        </Text>
      ) : null}
    </Animated.View>
  );
}

const SPARKS = 14;

function Spark({ i, delay, reach }: { i: number; delay: number; reach: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withDelay(delay, withTiming(1, { duration: 620, easing: EASE })));
  }, [delay, t]);
  const style = useAnimatedStyle(() => ({
    opacity: t.get() === 0 ? 0 : 1 - t.get() ** 3,
    transform: [{ rotate: `${(360 / SPARKS) * i}deg` }, { translateY: -reach * (0.45 + 0.55 * t.get()) }, { scaleY: 1 - t.get() * 0.8 }],
  }));
  return <Animated.View style={[styles.spark, { backgroundColor: COURSE_COLORS[i % COURSE_COLORS.length] }, style]} />;
}

/** One ring of sparks thrown out from the centre of its parent. The idea is React Bits' ClickSpark. */
export function Sparks({ delay = 0, reach = 120 }: { delay?: number; reach?: number }) {
  if (useReducedMotion()) return null;
  return (
    <View pointerEvents="none" style={styles.sparks}>
      {Array.from({ length: SPARKS }, (_, i) => (
        <Spark key={i} i={i} delay={delay} reach={reach} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  stamp: { borderWidth: 4, borderRadius: radius.sm, paddingHorizontal: 9, paddingVertical: 4, alignItems: 'center' },
  label: { fontFamily: font.display, fontSize: 29, lineHeight: 32, letterSpacing: 1 },
  detail: { fontFamily: font.displayMedium, fontSize: 18, lineHeight: 21 },
  sparks: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  spark: { position: 'absolute', width: 6, height: 30, borderRadius: 3 },
});
