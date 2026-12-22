import { useEffect, type ReactNode } from 'react';
import { Pressable, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { haptic } from '@/lib/haptics';

// One curve and one spring for the whole app, so everything moves alike.
export const EASE = Easing.bezier(0.22, 1, 0.36, 1);
export const SPRING = { damping: 20, stiffness: 260, mass: 0.8 };

/** Fades and rises into place. `index` staggers siblings; later ones share the last delay. */
export function Enter({ index = 0, style, children }: { index?: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  return (
    <Animated.View entering={FadeInDown.duration(420).delay(Math.min(index, 6) * 55).easing(EASE)} style={style}>
      {children}
    </Animated.View>
  );
}

/** A pressable that gives under the finger and ticks when tapped. */
export function Press({
  children,
  style,
  containerStyle,
  scaleTo = 0.97,
  onPress,
  ...rest
}: Omit<PressableProps, 'children' | 'style'> & {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Layout of the touch area itself, for example flex or absolute position. */
  containerStyle?: StyleProp<ViewStyle>;
  scaleTo?: number;
}) {
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <Pressable
      {...rest}
      style={containerStyle}
      onPressIn={() => scale.set(withSpring(scaleTo, SPRING))}
      onPressOut={() => scale.set(withSpring(1, SPRING))}
      onPress={(e) => {
        haptic.tap();
        onPress?.(e);
      }}>
      <Animated.View style={[style, animated]}>{children}</Animated.View>
    </Pressable>
  );
}

/** A dot with a ring that keeps spreading. Only for things happening right now. */
export function LiveDot({ color, size = 8 }: { color: string; size?: number }) {
  const reduced = useReducedMotion();
  const t = useSharedValue(0);
  useEffect(() => {
    if (!reduced) t.set(withRepeat(withTiming(1, { duration: 1800, easing: Easing.out(Easing.quad) }), -1));
  }, [reduced, t]);
  const ring = useAnimatedStyle(() => ({ opacity: 0.5 * (1 - t.get()), transform: [{ scale: 1 + t.get() * 1.8 }] }));
  const dot: ViewStyle = { width: size, height: size, borderRadius: size / 2, backgroundColor: color };
  return (
    <View style={{ width: size, height: size }}>
      {reduced ? null : <Animated.View style={[dot, { position: 'absolute' }, ring]} />}
      <View style={dot} />
    </View>
  );
}

/** A bar that eases to `value` (0 to 1). */
export function Progress({ value, color, track, height = 6 }: { value: number; color: string; track: string; height?: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withDelay(250, withTiming(Math.min(1, Math.max(0, value)), { duration: 900, easing: EASE })));
  }, [t, value]);
  const fill = useAnimatedStyle(() => ({ transform: [{ translateX: `${(t.get() - 1) * 100}%` }] }));
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: track, overflow: 'hidden' }}>
      <Animated.View style={[{ height, borderRadius: height / 2, backgroundColor: color }, fill]} />
    </View>
  );
}
