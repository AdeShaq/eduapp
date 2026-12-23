import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { haptic } from '@/lib/haptics';
import { usePalette } from '@/theme';

import { dragging, SPRING } from './motion';
import { T } from './ui';

const FAR = 96;

/** Swipe a row right to mark it read. The word behind it goes solid once letting go will do it. */
export function SwipeToRead({ enabled, onRead, children }: { enabled: boolean; onRead: () => void; children: ReactNode }) {
  const p = usePalette();
  const x = useSharedValue(0);
  const pan = usePanGesture({
    enabled,
    runOnJS: true,
    activeOffsetX: [-1000, 14],
    failOffsetY: [-12, 12],
    onUpdate: (e) => {
      dragging();
      const at = Math.max(0, e.translationX);
      const next = at < FAR ? at : FAR + (at - FAR) * 0.3;
      if (x.get() < FAR && next >= FAR) haptic.select();
      x.set(next);
    },
    onDeactivate: () => {
      dragging();
      if (x.get() >= FAR) {
        haptic.success();
        onRead();
      }
      x.set(withSpring(0, SPRING));
    },
  });
  const row = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  const word = useAnimatedStyle(() => ({ opacity: x.get() >= FAR ? 1 : (x.get() / FAR) * 0.5 }));
  return (
    <View style={{ overflow: 'hidden' }}>
      <Animated.View style={[styles.word, word]} importantForAccessibility="no-hide-descendants">
        <T variant="heading">Read</T>
      </Animated.View>
      <GestureDetector gesture={pan} touchAction="pan-y">
        <Animated.View style={[{ backgroundColor: p.surface }, row]}>{children}</Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({ word: { ...StyleSheet.absoluteFill, justifyContent: 'center' } });
