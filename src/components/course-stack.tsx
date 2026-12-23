import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';

import type { Course } from '@/lib/types';
import { cover, font, radius, space } from '@/theme';

import { Source } from './expand';
import { Sheen, stock } from './material';
import { Press, SPRING } from './motion';
import { T } from './ui';

const TALL = 156;
const SHOWN = 96;

function CourseCard({ c, i, last, foot }: { c: Course; i: number; last: boolean; foot?: string | null }) {
  const { bg, ink } = cover(c.color);
  const reduced = useReducedMotion();
  // Starts tucked behind the card above, then drops into place.
  const t = useSharedValue(reduced ? 1 : 0);
  const lift = useSharedValue(0);
  useEffect(() => {
    if (!reduced) t.set(withDelay(80 + Math.min(i, 8) * 45, withSpring(1, SPRING)));
  }, [i, reduced, t]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: (t.get() - 1) * SHOWN * Math.min(i, 3) - lift.get() * 18 }],
  }));
  return (
    <Animated.View style={[{ height: last ? TALL : SHOWN }, style]}>
      <Source href={`/course/${c.id}`} same data={c}>
        {(open) => (
          <Press
            accessibilityRole="button"
            accessibilityLabel={`${c.code} ${c.title}`}
            scaleTo={1}
            onPressIn={() => lift.set(withSpring(1, SPRING))}
            onPressOut={() => lift.set(withSpring(0, SPRING))}
            onPress={open}
            style={[styles.card, stock(bg, 'high')]}>
            <Sheen />
            <View style={{ flex: 1 }}>
              <Text
                allowFontScaling={false}
                numberOfLines={1}
                style={{ fontFamily: font.display, fontSize: 44, lineHeight: 46, color: ink }}>
                {c.code}
              </Text>
              <T variant="label" color={ink} numberOfLines={1}>
                {c.title}
              </T>
              {last && foot ? (
                <T variant="small" color={ink} numberOfLines={1} style={{ marginTop: 'auto' }}>
                  {foot}
                </T>
              ) : null}
            </View>
          </Press>
        )}
      </Source>
    </Animated.View>
  );
}

/** Courses as cards standing in a pocket. Holding one pulls it up; letting go opens it. */
export function CourseStack({ courses, foot }: { courses: Course[]; foot: (c: Course) => string | null }) {
  return (
    <View>
      {courses.map((c, i) => (
        <CourseCard key={c.id} c={c} i={i} last={i === courses.length - 1} foot={foot(c)} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { height: TALL, borderRadius: radius.xl, paddingHorizontal: space.xl, paddingVertical: space.lg, overflow: 'hidden' },
});
