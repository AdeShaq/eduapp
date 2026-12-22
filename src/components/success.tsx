import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { usePalette } from '@/theme';

import { EASE } from './motion';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const LENGTH = 74;

/** A disc that lands, a tick that draws itself, and one ring that spreads out. */
export function SuccessMark({ size = 120 }: { size?: number }) {
  const p = usePalette();
  const disc = useSharedValue(0);
  const tick = useSharedValue(0);
  const ring = useSharedValue(0);
  useEffect(() => {
    disc.set(withSpring(1, { damping: 14, stiffness: 180 }));
    ring.set(withDelay(160, withTiming(1, { duration: 900, easing: EASE })));
    tick.set(withDelay(220, withTiming(1, { duration: 420, easing: EASE })));
  }, [disc, ring, tick]);
  const discStyle = useAnimatedStyle(() => ({ transform: [{ scale: disc.get() }] }));
  const ringStyle = useAnimatedStyle(() => ({ opacity: 0.5 * (1 - ring.get()), transform: [{ scale: 1 + ring.get() * 0.7 }] }));
  const tickProps = useAnimatedProps(() => ({ strokeDashoffset: LENGTH * (1 - tick.get()) }));
  const circle = { width: size, height: size, borderRadius: size / 2, backgroundColor: p.positive } as const;
  return (
    <View style={{ width: size, height: size }}>
      <Animated.View style={[circle, { position: 'absolute' }, ringStyle]} />
      <Animated.View style={[circle, { alignItems: 'center', justifyContent: 'center' }, discStyle]}>
        <Svg width={size * 0.6} height={size * 0.6} viewBox="0 0 72 72">
          <AnimatedPath
            d="M14 38 L30 54 L58 20"
            stroke={p.surface}
            strokeWidth={9}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
            strokeDasharray={LENGTH}
            animatedProps={tickProps}
          />
        </Svg>
      </Animated.View>
    </View>
  );
}
