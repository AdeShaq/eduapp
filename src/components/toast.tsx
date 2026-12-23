import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { haptic } from '@/lib/haptics';
import { radius, space, usePalette } from '@/theme';

import { stock } from './material';
import { EASE } from './motion';
import { Icon, T } from './ui';

type Toast = { id: number; text: string; tone: 'good' | 'bad' };

let nextId = 1;
let show: ((t: Toast) => void) | null = null;

/** A short message that slides in at the top and leaves by itself. */
export function toast(text: string, tone: Toast['tone'] = 'good') {
  if (tone === 'good') haptic.success();
  else haptic.error();
  show?.({ id: nextId++, text, tone });
}

export function ToastHost() {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const [current, setCurrent] = useState<Toast | null>(null);

  useEffect(() => {
    show = setCurrent;
    return () => {
      show = null;
    };
  }, []);
  useEffect(() => {
    if (!current) return;
    // Longer messages stay longer.
    const t = setTimeout(() => setCurrent(null), 2200 + current.text.length * 40);
    return () => clearTimeout(t);
  }, [current]);

  return (
    <View
      pointerEvents="none"
      style={{ position: 'absolute', top: insets.top + space.sm, left: space.lg, right: space.lg, alignItems: 'center' }}>
      {current ? (
        <Animated.View
          key={current.id}
          accessibilityLiveRegion="polite"
          entering={FadeInUp.duration(320).easing(EASE)}
          exiting={FadeOutUp.duration(200)}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: space.sm,
            maxWidth: 480,
            paddingVertical: space.md,
            paddingHorizontal: space.lg,
            borderRadius: radius.lg,
            ...stock(p.text, 'high'),
          }}>
          <Icon
            name={current.tone === 'good' ? 'checkmark-circle' : 'alert-circle'}
            size={20}
            color={current.tone === 'good' ? '#4FD1A5' : p.now}
          />
          <T variant="label" color={p.bg} style={{ flexShrink: 1 }}>
            {current.text}
          </T>
        </Animated.View>
      ) : null}
    </View>
  );
}
