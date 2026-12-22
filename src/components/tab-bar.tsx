import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { haptic } from '@/lib/haptics';
import { font, usePalette } from '@/theme';

import { SPRING } from './motion';
import { Ionicons, type IconName } from './ui';

const PILL = 60;

const ICONS: Record<string, [off: IconName, on: IconName]> = {
  index: ['today-outline', 'today'],
  week: ['calendar-outline', 'calendar'],
  courses: ['book-outline', 'book'],
  inbox: ['notifications-outline', 'notifications'],
  profile: ['person-outline', 'person'],
};

function TabIcon({ name, on, color }: { name: string; on: boolean; color: string }) {
  const s = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    s.set(withSpring(on ? 1 : 0, SPRING));
  }, [on, s]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: 1 + s.get() * 0.1 }, { translateY: -s.get() }] }));
  return (
    <Animated.View style={style}>
      <Ionicons name={ICONS[name]?.[on ? 1 : 0] ?? 'ellipse-outline'} size={22} color={color} />
    </Animated.View>
  );
}

/** Bottom tabs with a pill that slides to the selected one. */
export function TabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const p = usePalette();
  const [width, setWidth] = useState(0);
  const each = width / state.routes.length;
  const x = useSharedValue(state.index);
  useEffect(() => {
    x.set(withSpring(state.index, SPRING));
  }, [state.index, x]);
  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() * each + (each - PILL) / 2 }] }));

  return (
    <View
      accessibilityRole="tablist"
      style={[styles.bar, { backgroundColor: p.surface, borderTopColor: p.line, paddingBottom: Math.max(insets.bottom, 6) }]}>
      <View style={styles.row} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width ? <Animated.View style={[styles.pill, { backgroundColor: p.accentSoft }, pill]} /> : null}
        {state.routes.map((route, i) => {
          const on = i === state.index;
          const { title, tabBarBadge } = descriptors[route.key].options;
          const color = on ? p.accent : p.muted;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={tabBarBadge ? `${title}, ${tabBarBadge} unread` : title}
              style={styles.tab}
              onPress={() => {
                const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (on || event.defaultPrevented) return;
                haptic.select();
                navigateToTab(route.key);
              }}>
              <View style={styles.icon}>
                <TabIcon name={route.name} on={on} color={color} />
                {tabBarBadge ? (
                  <View style={[styles.badge, { backgroundColor: p.now, borderColor: p.surface }]}>
                    <Text allowFontScaling={false} style={styles.badgeText}>
                      {tabBarBadge}
                    </Text>
                  </View>
                ) : null}
              </View>
              <Text allowFontScaling={false} style={[styles.label, { color, fontFamily: on ? font.semibold : font.medium }]}>
                {title}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8 },
  row: { flexDirection: 'row', width: '100%', maxWidth: 560, alignSelf: 'center' },
  pill: { position: 'absolute', left: 0, top: 0, width: PILL, height: 32, borderRadius: 16 },
  tab: { flex: 1, alignItems: 'center', gap: 3 },
  icon: { width: PILL, height: 32, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 11, lineHeight: 16 },
  badge: { position: 'absolute', top: -1, right: 8, minWidth: 18, height: 18, borderRadius: 9, borderWidth: 2, paddingHorizontal: 3, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontFamily: font.semibold, fontSize: 10, lineHeight: 13, color: '#14162B' },
});
