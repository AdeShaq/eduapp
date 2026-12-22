import { Tabs } from 'expo-router/js-tabs';
import type { ColorValue , Platform } from 'react-native';

import { Ionicons, type IconName } from '@/components/ui';
import { useMe } from '@/lib/auth';
import { useCachedQuery } from '@/lib/cache';
import { unreadCount } from '@/lib/data';
import { useLiveUpdates } from '@/lib/useLiveUpdates';
import { font, usePalette } from '@/theme';

const icon = (name: IconName, active: IconName) =>
  function TabBarIcon({ color, focused, size }: { color: ColorValue; focused: boolean; size: number }) {
    return <Ionicons name={focused ? active : name} color={color as string} size={size} />;
  };

export default function TabsLayout() {
  const me = useMe();
  const p = usePalette();
  useLiveUpdates(me);
  const { data: unread } = useCachedQuery(`unread-${me.id}`, unreadCount);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: p.accent,
        tabBarInactiveTintColor: p.muted,
        // The web default of 49 clips the Plex label; phones size the bar themselves.
        tabBarStyle: [{ backgroundColor: p.surface, borderTopColor: p.line }, Platform.OS === 'web' && { height: 56 }],
        tabBarLabelStyle: { fontFamily: font.medium, fontSize: 10, lineHeight: 14 },
        sceneStyle: { backgroundColor: p.bg },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Today', tabBarIcon: icon('today-outline', 'today') }} />
      <Tabs.Screen name="week" options={{ title: 'Week', tabBarIcon: icon('calendar-outline', 'calendar') }} />
      <Tabs.Screen name="courses" options={{ title: 'Courses', tabBarIcon: icon('book-outline', 'book') }} />
      <Tabs.Screen
        name="inbox"
        options={{
          title: 'Inbox',
          tabBarIcon: icon('notifications-outline', 'notifications'),
          tabBarBadge: unread ? (unread > 99 ? '99+' : unread) : undefined,
          tabBarBadgeStyle: { backgroundColor: p.accent, color: p.onPrimary, fontFamily: font.monoMedium, fontSize: 10 },
        }}
      />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: icon('person-outline', 'person') }} />
    </Tabs>
  );
}
