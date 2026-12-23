import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';

import { font } from '@/theme';

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

function Digit({ n, size, color }: { n: number; size: number; color: string }) {
  const line = Math.round(size * 1.06);
  const reduced = useReducedMotion();
  const y = useSharedValue(n);
  useEffect(() => {
    y.set(reduced ? n : withSpring(n, { damping: 18, stiffness: 140, mass: 0.9 }));
  }, [n, reduced, y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: -y.get() * line }] }));
  return (
    // Every figure gets the width of the widest one, so nothing shifts as it rolls.
    <View style={{ width: size * 0.465, height: line, overflow: 'hidden' }}>
      <Animated.View style={style}>
        {DIGITS.map((d) => (
          <Text key={d} allowFontScaling={false} style={[styles.char, { fontSize: size, lineHeight: line, height: line, color }]}>
            {d}
          </Text>
        ))}
      </Animated.View>
    </View>
  );
}

/** Text whose digits roll to their new value, like a departures board. The idea is React Bits' Counter. */
export function Roll({ value, size, color, strike }: { value: string; size: number; color: string; strike?: boolean }) {
  const line = Math.round(size * 1.06);
  // Keyed from the right, so 100 to 99 rolls the units instead of rebuilding the row.
  const chars = value.split('');
  return (
    <View accessible accessibilityLabel={value} style={{ flexDirection: 'row' }}>
      {chars.map((c, i) => {
        const key = chars.length - i;
        return /\d/.test(c) ? (
          <Digit key={key} n={Number(c)} size={size} color={color} />
        ) : (
          <Text key={`${key}${c}`} allowFontScaling={false} style={[styles.char, { fontSize: size, lineHeight: line, color }]}>
            {c === ' ' ? '\u00A0' : c}
          </Text>
        );
      })}
      {strike ? <View style={[styles.strike, { top: line * 0.5, height: Math.max(2, size * 0.05), backgroundColor: color }]} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  char: { fontFamily: font.display, textAlign: 'center' },
  strike: { position: 'absolute', left: 0, right: 0 },
});
