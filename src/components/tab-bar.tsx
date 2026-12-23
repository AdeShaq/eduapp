import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { haptic } from '@/lib/haptics';
import { font, space, useDark, usePalette } from '@/theme';

import { gradient, stock } from './material';
import { SPRING } from './motion';
import { Ionicons, type IconName } from './ui';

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
      <Ionicons name={ICONS[name]?.[on ? 1 : 0] ?? 'ellipse-outline'} size={24} color={color} />
    </Animated.View>
  );
}

/** Bottom tabs floating over the page as one piece, with a key that slides under the selected one. */
export function TabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const p = usePalette();
  const dark = useDark();
  const [width, setWidth] = useState(0);
  const each = width / state.routes.length;
  const x = useSharedValue(state.index);
  useEffect(() => {
    x.set(withSpring(state.index, SPRING));
  }, [state.index, x]);
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() * each }] }));

  return (
    <View pointerEvents="box-none" style={[styles.float, { paddingBottom: dockGap(insets.bottom) }]}>
      {/* The page fades out underneath, so nothing is read through the gap. */}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, gradient(`linear-gradient(180deg, ${p.bg}00, ${p.bg} 62%)`)]} />
      <View
        accessibilityRole="tablist"
        style={[
          styles.dock,
          {
            backgroundColor: dark ? '#232324' : '#FFFFFF',
            boxShadow: dark
              ? 'inset 0 1px 0 rgba(255, 255, 255, 0.14), 0 2px 4px rgba(0, 0, 0, 0.6), 0 16px 28px -8px rgba(0, 0, 0, 0.8)'
              : 'inset 0 -2px 0 rgba(20, 20, 16, 0.08), 0 1px 3px rgba(20, 20, 16, 0.14), 0 16px 28px -10px rgba(20, 20, 16, 0.32)',
          },
        ]}>
        <View style={styles.row} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
          {width ? <Animated.View style={[styles.thumb, stock(p.text), { width: each }, thumb]} /> : null}
          {state.routes.map((route, i) => {
            const on = i === state.index;
            const { title, tabBarBadge } = descriptors[route.key].options;
            const color = on ? p.onPrimary : p.text2;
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
                    <View style={[styles.badge, { backgroundColor: p.now }]}>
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
    </View>
  );
}

const DOCK = 66;
const dockGap = (inset: number) => Math.max(inset, space.md);
/** How much of the page the bar covers. */
export const dockSpace = (inset: number) => DOCK + dockGap(inset);

const styles = StyleSheet.create({
  float: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: space.md, paddingTop: space.xxl },
  dock: { height: DOCK, width: '100%', maxWidth: 520, alignSelf: 'center', borderRadius: 24, padding: 5 },
  row: { flex: 1, flexDirection: 'row' },
  thumb: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 19 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  icon: { width: 60, height: 28, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 12, lineHeight: 16 },
  badge: {
    position: 'absolute',
    top: -2,
    right: 9,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.45), 0 1px 2px rgba(0, 0, 0, 0.35)',
  },
  badgeText: { fontFamily: font.semibold, fontSize: 10, lineHeight: 13, color: '#121212' },
});
