import { StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';

import { BRAND, font, radius, space } from '@/theme';

import { Logo } from './logo';
import { Sheen, stock } from './material';
import { T } from './ui';

/** Your account as a card you can tilt with a finger, after React Bits' TiltedCard. */
export function IdCard({ name, role, department, email }: { name: string; role: string; department?: string | null; email?: string }) {
  const reduced = useReducedMotion();
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const pan = usePanGesture({
    enabled: !reduced,
    runOnJS: true,
    activeOffsetX: [-8, 8],
    failOffsetY: [-12, 12],
    onUpdate: (e) => {
      x.set(Math.max(-1, Math.min(1, e.translationX / 160)));
      y.set(Math.max(-1, Math.min(1, e.translationY / 160)));
    },
    onDeactivate: () => {
      x.set(withSpring(0, { damping: 9, stiffness: 120 }));
      y.set(withSpring(0, { damping: 9, stiffness: 120 }));
    },
  });
  const style = useAnimatedStyle(() => ({
    transform: [{ perspective: 900 }, { rotateY: `${x.get() * 16}deg` }, { rotateX: `${-y.get() * 12}deg` }],
  }));
  return (
    <GestureDetector gesture={pan} touchAction="pan-y">
      <Animated.View style={[styles.card, stock(BRAND, 'high'), style]}>
        <Sheen shift={x} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <Logo size={34} />
          <T variant="heading" color="#FFFFFF">
            {role}
          </T>
        </View>
        <View>
          <Text numberOfLines={2} style={{ fontFamily: font.display, fontSize: 46, lineHeight: 46, color: '#FFFFFF' }}>
            {name || 'Your name'}
          </Text>
          <T color="#FFFFFF" numberOfLines={1} style={{ marginTop: 6 }}>
            {department || email}
          </T>
          {department ? (
            <T variant="small" color="#FFFFFF" numberOfLines={1}>
              {email}
            </T>
          ) : null}
        </View>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 212,
    borderRadius: radius.xl,
    padding: space.xl,
    gap: space.xxl,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
});
