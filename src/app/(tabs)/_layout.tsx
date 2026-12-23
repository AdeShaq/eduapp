import { router } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { useEffect } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { dockSpace, TabBar } from '@/components/tab-bar';
import { DockSpace } from '@/components/ui';
import { useMe } from '@/lib/auth';
import { useCachedQuery } from '@/lib/cache';
import { unreadCount } from '@/lib/data';
import type { Profile } from '@/lib/types';
import { useLiveUpdates } from '@/lib/useLiveUpdates';
import { useWelcomed } from '@/lib/welcome';
import { usePalette } from '@/theme';

function LiveUpdates({ me }: { me: Profile }) {
  useLiveUpdates(me);
  return null;
}

export default function TabsLayout() {
  const me = useMe();
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const welcomed = useWelcomed(me.id);
  const { data: unread } = useCachedQuery(`unread-${me.id}`, unreadCount);

  useEffect(() => {
    if (welcomed === false) router.push('/welcome');
  }, [welcomed]);

  return (
    <DockSpace value={dockSpace(insets.bottom)}>
      {/* Asks for notification permission, so it waits until the welcome has explained why. */}
      {welcomed ? <LiveUpdates me={me} /> : null}
      <Tabs
        tabBar={(props) => <TabBar {...props} />}
        screenOptions={{ headerShown: false, animation: 'shift', sceneStyle: { backgroundColor: p.bg } }}>
        <Tabs.Screen name="index" options={{ title: 'Today' }} />
        <Tabs.Screen name="week" options={{ title: 'Week' }} />
        <Tabs.Screen name="courses" options={{ title: 'Courses' }} />
        <Tabs.Screen name="inbox" options={{ title: 'Inbox', tabBarBadge: unread ? (unread > 99 ? '99+' : unread) : undefined }} />
        <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
      </Tabs>
    </DockSpace>
  );
}
