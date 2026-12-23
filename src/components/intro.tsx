import { Image } from 'expo-image';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { haptic } from '@/lib/haptics';
import { BRAND } from '@/theme';

import { stock } from './material';
import { EASE } from './motion';

/**
 * Picks up exactly where the splash screen leaves off: the same mark in the same
 * place. The mark is pressed, then the whole blue sheet is flicked away like the
 * top card of a deck and the app comes up from underneath.
 */
export function Intro({ ready, children }: { ready: boolean; children: ReactNode }) {
  const { height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const [drawn, setDrawn] = useState(false);
  const [over, setOver] = useState(false);
  const press = useSharedValue(0);
  const t = useSharedValue(0);

  useEffect(() => {
    if (!ready || !drawn) return;
    SplashScreen.hideAsync().catch(() => {});
    press.set(withDelay(80, withTiming(1, { duration: 150 })));
    const felt = setTimeout(haptic.settle, 200);
    t.set(
      withDelay(
        300,
        withTiming(1, { duration: reduced ? 200 : 680, easing: EASE }, () => scheduleOnRN(setOver, true)),
      ),
    );
    return () => clearTimeout(felt);
  }, [drawn, press, ready, reduced, t]);

  const sheet = useAnimatedStyle(() =>
    reduced
      ? { opacity: 1 - t.get() }
      : {
          borderRadius: interpolate(t.get(), [0, 0.25], [0, 44], 'clamp'),
          transform: [
            { translateY: -t.get() * (height + 160) },
            { rotate: `${-7 * t.get()}deg` },
            { scale: interpolate(t.get(), [0, 0.3], [1, 0.94], 'clamp') },
          ],
        },
  );
  const mark = useAnimatedStyle(() => ({ transform: [{ scale: reduced ? 1 : 1 - press.get() * 0.1 * (1 - Math.min(1, t.get() * 4)) }] }));
  const app = useAnimatedStyle(() => (reduced ? {} : { transform: [{ scale: 0.93 + 0.07 * t.get() }] }));

  return (
    <View style={{ flex: 1, backgroundColor: over ? undefined : '#0C0C0D' }}>
      <Animated.View style={[{ flex: 1 }, app]}>{children}</Animated.View>
      {over ? null : (
        <Animated.View style={[StyleSheet.absoluteFill, styles.sheet, stock(BRAND, 'high'), sheet]}>
          <StatusBar style="light" />
          <Animated.View style={mark}>
            <Image
              source={require('../../assets/images/splash-icon.png')}
              style={{ width: 160, height: 160 }}
              onDisplay={() => setDrawn(true)}
              onError={() => setDrawn(true)}
            />
          </Animated.View>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({ sheet: { alignItems: 'center', justifyContent: 'center' } });
