import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { EASE } from './motion';

// An E drawn as a timetable: the spine is the day, the arms are classes and the
// orange one is "now". The same proportions as assets/images/icon.png.
const ARMS = [
  { top: 0, left: 0, width: 1, color: '#FFFFFF' },
  { top: 0.375, left: 0.25, width: 0.55, color: '#FF6A2B' },
  { top: 0.75, left: 0, width: 1, color: '#FFFFFF' },
];

function Arm({ i, size, top, left, width, color }: { i: number; size: number } & (typeof ARMS)[number]) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withDelay(260 + i * 120, withTiming(1, { duration: 620, easing: EASE })));
  }, [i, t]);
  const w = size * width;
  const r = size * 0.1;
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: (t.get() - 1) * w }] }));
  return (
    <View
      style={{
        position: 'absolute',
        top: size * top,
        left: size * left,
        width: w,
        height: size * 0.25,
        borderTopRightRadius: r,
        borderBottomRightRadius: r,
        borderTopLeftRadius: left ? 0 : r,
        borderBottomLeftRadius: left ? 0 : r,
        overflow: 'hidden',
      }}>
      <Animated.View style={[{ flex: 1, borderTopRightRadius: r, borderBottomRightRadius: r, backgroundColor: color }, style]} />
    </View>
  );
}

/** The EduAPP mark, for use on the brand colour. The day drops in, then its classes slide out. */
export function Logo({ size = 56 }: { size?: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withDelay(60, withTiming(1, { duration: 420, easing: EASE })));
  }, [t]);
  const spine = useAnimatedStyle(() => ({ transform: [{ translateY: (t.get() - 1) * size }] }));
  return (
    <View accessible accessibilityLabel="EduAPP" style={{ width: size, height: size, overflow: 'hidden' }}>
      <Animated.View style={[{ width: size * 0.25, height: size, borderRadius: size * 0.1, backgroundColor: '#FFFFFF' }, spine]} />
      {ARMS.map((arm, i) => (
        <Arm key={i} i={i} size={size} {...arm} />
      ))}
    </View>
  );
}
