import { isToday } from 'date-fns';
import { router } from 'expo-router';
import { View } from 'react-native';

import { Press } from '@/components/motion';
import { SwipeToRead } from '@/components/swipe-to-read';
import { Button, Empty, Header, List, Screen, Section, Skeleton, T } from '@/components/ui';
import { useMe } from '@/lib/auth';
import { useCachedQuery } from '@/lib/cache';
import { listInbox, markAllRead, markRead } from '@/lib/data';
import { relative } from '@/lib/dates';
import type { InboxItem, NotificationKind } from '@/lib/types';
import { font, usePalette } from '@/theme';

const KINDS: Record<NotificationKind, string> = {
  class_changed: 'Class change',
  announcement: 'Announcement',
  assignment: 'Assignment',
  exam: 'Exam',
  system: 'Attenda',
};

function open(item: InboxItem) {
  if (!item.read_at) markRead(item.id).catch(() => {});
  if (item.data.session_id) router.push(`/session/${item.data.session_id}`);
  else if (item.data.course_id) router.push(`/course/${item.data.course_id}`);
  else if (item.data.screen === 'admin') router.push('/admin');
}

function Item({ n }: { n: InboxItem }) {
  const p = usePalette();
  const unread = !n.read_at;
  return (
    <SwipeToRead enabled={unread} onRead={() => markRead(n.id).catch(() => {})}>
      <Press
        accessibilityRole="button"
        accessibilityLabel={`${unread ? 'Unread. ' : ''}${n.title}`}
        accessibilityActions={unread ? [{ name: 'read', label: 'Mark as read' }] : undefined}
        onAccessibilityAction={() => markRead(n.id).catch(() => {})}
        scaleTo={0.985}
        onPress={() => open(n)}
        style={{ paddingVertical: 14, gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {unread ? <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: p.now }} /> : null}
          <T variant="meta" tone="secondary" style={{ flex: 1 }}>
            {KINDS[n.kind]}
          </T>
          <T variant="meta" tone="muted">
            {relative(n.created_at)}
          </T>
        </View>
        <T variant="label" tone={unread ? 'primary' : 'secondary'} numberOfLines={2} style={!unread && { fontFamily: font.medium }}>
          {n.title}
        </T>
        {n.body ? (
          <T variant="small" tone="secondary" numberOfLines={3}>
            {n.body}
          </T>
        ) : null}
      </Press>
    </SwipeToRead>
  );
}

export default function Inbox() {
  const me = useMe();
  const inbox = useCachedQuery(`inbox-${me.id}`, listInbox);
  const items = inbox.data ?? [];
  const unread = items.filter((n) => !n.read_at).length;
  const today = items.filter((n) => isToday(new Date(n.created_at)));
  const earlier = items.filter((n) => !isToday(new Date(n.created_at)));

  return (
    <Screen refreshing={inbox.refreshing} onRefresh={inbox.refresh}>
      <Header
        title="Inbox"
        sub={inbox.data ? (unread ? `${unread} unread` : 'All read') : undefined}
        action={unread ? <Button title="Mark all read" kind="ghost" onPress={() => markAllRead().catch(() => {})} /> : null}
      />

      {items.length ? (
        <>
          {today.length ? (
            <Section title="Today">
              <List>
                {today.map((n) => (
                  <Item key={n.id} n={n} />
                ))}
              </List>
            </Section>
          ) : null}
          {earlier.length ? (
            <Section title="Earlier">
              <List>
                {earlier.map((n) => (
                  <Item key={n.id} n={n} />
                ))}
              </List>
            </Section>
          ) : null}
        </>
      ) : inbox.loading ? (
        <Skeleton rows={4} />
      ) : (
        <Empty title="Nothing yet" body="Cancellations, room changes, announcements and new deadlines arrive here" />
      )}
    </Screen>
  );
}
