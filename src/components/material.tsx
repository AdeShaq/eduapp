import { useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, {
  SensorType,
  useAnimatedSensor,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';

import { useDark } from '@/theme';

// One light for the whole app, above the top of the screen. Anything raised
// catches it on its top edge, turns its bottom edge away from it, and drops its
// shadow downwards. Anything pressed in is the other way round.

export const gradient = (css: string): ViewStyle =>
  Platform.OS === 'web' ? ({ backgroundImage: css } as ViewStyle) : { experimental_backgroundImage: css };

/** Printed card stock in one colour: lit from the top, with a visible edge at the bottom. */
export function stock(hex: string, lift: 'rest' | 'high' = 'rest'): ViewStyle {
  const drop = lift === 'high' ? '0 18px 28px -10px rgba(10, 10, 20, 0.38)' : '0 10px 18px -8px rgba(10, 10, 20, 0.3)';
  return {
    backgroundColor: hex,
    ...gradient('linear-gradient(180deg, rgba(255, 255, 255, 0.14) 0%, rgba(255, 255, 255, 0) 45%, rgba(0, 0, 0, 0.07) 100%)'),
    boxShadow: `inset 0 1.5px 0 rgba(255, 255, 255, 0.42), inset 0 -3px 0 rgba(0, 0, 0, 0.17), 0 1px 2px rgba(10, 10, 20, 0.22), ${drop}`,
  };
}

/** A sheet of paper lying on the page. */
export function useSheet(): ViewStyle {
  return useDark()
    ? {
        backgroundColor: '#1B1B1C',
        boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.1), 0 1px 2px rgba(0, 0, 0, 0.6), 0 10px 20px -8px rgba(0, 0, 0, 0.7)',
      }
    : {
        backgroundColor: '#FFFFFF',
        boxShadow: 'inset 0 -1.5px 0 rgba(20, 20, 16, 0.07), 0 1px 2px rgba(20, 20, 16, 0.1), 0 10px 20px -10px rgba(20, 20, 16, 0.2)',
      };
}

/** Pressed into the page: inputs, tracks and empty places. */
export function useWell(): ViewStyle {
  return useDark()
    ? { backgroundColor: '#050505', boxShadow: 'inset 0 2px 4px rgba(0, 0, 0, 0.9), 0 1px 0 rgba(255, 255, 255, 0.09)' }
    : { backgroundColor: '#E1E1DD', boxShadow: 'inset 0 2px 4px rgba(20, 20, 16, 0.16), 0 1px 0 rgba(255, 255, 255, 0.9)' };
}

/** The same, cut into a coloured card. */
export const groove: ViewStyle = {
  backgroundColor: 'rgba(0, 0, 0, 0.1)',
  boxShadow: 'inset 0 1.5px 3px rgba(0, 0, 0, 0.22), 0 1px 0 rgba(255, 255, 255, 0.2)',
};

function Band({ shift }: { shift: SharedValue<number> }) {
  const [width, setWidth] = useState(0);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: (shift.get() * 0.9 - 0.12) * width }] }));
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          gradient(
            'linear-gradient(112deg, rgba(255, 255, 255, 0) 30%, rgba(255, 255, 255, 0.13) 47%, rgba(255, 255, 255, 0.2) 50%, rgba(255, 255, 255, 0.05) 56%, rgba(255, 255, 255, 0) 70%)',
          ),
          style,
        ]}
      />
    </View>
  );
}

function TiltBand({ shift }: { shift: SharedValue<number> }) {
  const gravity = useAnimatedSensor(SensorType.GRAVITY, { interval: 32 });
  const both = useDerivedValue(() => {
    const lean = Math.max(-1, Math.min(1, gravity.sensor.get().x / 5));
    return withSpring(shift.get() + lean, { damping: 24, stiffness: 140 });
  });
  return <Band shift={both} />;
}

/**
 * Light sliding across a card as it moves. `shift` runs from -1 to 1 with the
 * finger; on a phone, leaning the phone moves it too. The sensor only runs while
 * the screen is in front.
 */
export function Sheen({ shift }: { shift?: SharedValue<number> }) {
  const focused = useIsFocused();
  const reduced = useReducedMotion();
  const none = useSharedValue(0);
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    // Waits until the screen has arrived, so the sensor never starts mid-transition.
    const t = setTimeout(() => setSettled(focused), 500);
    return () => clearTimeout(t);
  }, [focused]);
  if (reduced) return null;
  return Platform.OS !== 'web' && focused && settled ? <TiltBand shift={shift ?? none} /> : <Band shift={shift ?? none} />;
}
