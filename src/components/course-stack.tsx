import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';

import type { Course } from '@/lib/types';
import { cover, font, radius, space, usePalette } from '@/theme';

import { Press, SPRING } from './motion';
import { T } from './ui';

const TALL = 156;
const SHOWN = 96;

function CourseCard({ c, i, last, foot, onPress }: { c: Course; i: number; last: boolean; foot?: string | null; onPress: () => void }) {
  const p = usePalette();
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
      <Press
        accessibilityRole="button"
        accessibilityLabel={`${c.code} ${c.title}`}
        scaleTo={1}
        onPressIn={() => lift.set(withSpring(1, SPRING))}
        onPressOut={() => lift.set(withSpring(0, SPRING))}
        onPress={onPress}
        style={[styles.card, { backgroundColor: bg, borderColor: p.bg }]}>
        <View style={{ flex: 1 }}>
          <Text allowFontScaling={false} numberOfLines={1} style={{ fontFamily: font.display, fontSize: 44, lineHeight: 46, color: ink }}>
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
    </Animated.View>
  );
}

/** Courses as cards standing in a pocket. Holding one pulls it up; letting go opens it. */
export function CourseStack({
  courses,
  foot,
  onOpen,
}: {
  courses: Course[];
  foot: (c: Course) => string | null;
  onOpen: (c: Course) => void;
}) {
  return (
    <View>
      {courses.map((c, i) => (
        <CourseCard key={c.id} c={c} i={i} last={i === courses.length - 1} foot={foot(c)} onPress={() => onOpen(c)} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  // The border is the page colour, so two courses of one colour still read as two cards.
  card: {
    height: TALL,
    marginHorizontal: -2,
    marginTop: -2,
    borderWidth: 2,
    borderRadius: radius.xl,
    paddingHorizontal: space.xl,
    paddingVertical: 14,
  },
});
