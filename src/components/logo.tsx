import { Image } from 'expo-image';
import { useEffect } from 'react';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';

/** Half of the splash picture is the mark; the rest is room for its shadow. */
const ROOM = 1024 / 560;

/** The Attenda mark, the same solid piece as on the icon. It is set down onto whatever it is on. */
export function Logo({ size = 56 }: { size?: number }) {
  const reduced = useReducedMotion();
  const t = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (!reduced) t.set(withDelay(120, withSpring(1, { damping: 16, stiffness: 210 })));
  }, [reduced, t]);
  const style = useAnimatedStyle(() => ({ opacity: Math.min(1, t.get() * 3), transform: [{ scale: 1.35 - t.get() * 0.35 }] }));
  return (
    <Animated.View accessible accessibilityLabel="Attenda" style={[{ width: size, height: size }, style]}>
      <Image
        source={require('../../assets/images/splash-icon.png')}
        style={{ width: size * ROOM, height: size * ROOM, margin: (-size * (ROOM - 1)) / 2 }}
      />
    </Animated.View>
  );
}
