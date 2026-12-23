import { useEffect, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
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
    <Animated.View
      entering={FadeInDown.duration(420)
        .delay(Math.min(index, 6) * 55)
        .easing(EASE)}
      style={style}>
      {children}
    </Animated.View>
  );
}

/** How far a key travels, which is also how thick it looks. */
export const TRAVEL = 4;

/** A key with a side to it: it stands on the page and goes down under the finger. */
export function Key({
  children,
  style,
  containerStyle,
  edge,
  shadow = true,
  onPress,
  ...rest
}: Omit<PressableProps, 'children' | 'style'> & {
  children: ReactNode;
  /** The top of the key. */
  style?: StyleProp<ViewStyle>;
  containerStyle?: StyleProp<ViewStyle>;
  /** Colour of its side. */
  edge: string;
  shadow?: boolean;
}) {
  const down = useSharedValue(0);
  const face = useAnimatedStyle(() => ({ transform: [{ translateY: down.get() * (TRAVEL - 1) }] }));
  const { borderRadius } = StyleSheet.flatten(style) ?? {};
  return (
    <Pressable
      {...rest}
      style={[{ paddingBottom: TRAVEL }, containerStyle]}
      onPressIn={() => {
        haptic.tap();
        down.set(withTiming(1, { duration: 60 }));
      }}
      onPressOut={() => down.set(withSpring(0, { damping: 14, stiffness: 420, mass: 0.6 }))}
      onPress={(e) => {
        if (Date.now() - lastDrag > 250) onPress?.(e);
      }}>
      <View
        style={{
          position: 'absolute',
          top: TRAVEL * 2,
          bottom: 0,
          left: 0,
          right: 0,
          borderRadius,
          backgroundColor: edge,
          boxShadow: shadow ? '0 1px 2px rgba(10, 10, 20, 0.3), 0 8px 14px -6px rgba(10, 10, 20, 0.32)' : undefined,
        }}
      />
      <Animated.View style={[style, face]}>{children}</Animated.View>
    </Pressable>
  );
}

let lastDrag = 0;
/** Called by anything draggable, so the finger lifting at the end of a drag isn't also a tap. */
export const dragging = () => {
  lastDrag = Date.now();
};

/** A pressable that gives under the finger and ticks when tapped. */
export function Press({
  children,
  style,
  containerStyle,
  scaleTo = 0.97,
  onPress,
  onPressIn,
  onPressOut,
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
      onPressIn={(e) => {
        scale.set(withSpring(scaleTo, SPRING));
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        scale.set(withSpring(1, SPRING));
        onPressOut?.(e);
      }}
      onPress={(e) => {
        if (Date.now() - lastDrag < 250) return;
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
