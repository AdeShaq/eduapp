import { isToday } from 'date-fns';
import { router } from 'expo-router';
import { Text, View } from 'react-native';

import { Button, Empty, Header, Icon, List, ListRow, Screen, Section, text, type IconName } from '@/components/ui';
import { useMe } from '@/lib/auth';
import { useCachedQuery } from '@/lib/cache';
import { listInbox, markAllRead, markRead } from '@/lib/data';
import { relative } from '@/lib/dates';
import type { InboxItem, NotificationKind } from '@/lib/types';
import { font, usePalette } from '@/theme';

const ICONS: Record<NotificationKind, IconName> = {
  class_changed: 'swap-horizontal-outline',
  announcement: 'megaphone-outline',
  assignment: 'document-text-outline',
  exam: 'school-outline',
  system: 'information-circle-outline',
};

function open(item: InboxItem) {
  if (!item.read_at) markRead(item.id).catch(() => {});
  if (item.data.session_id) router.push(`/session/${item.data.session_id}`);
  else if (item.data.course_id) router.push(`/course/${item.data.course_id}`);
}

function Item({ n }: { n: InboxItem }) {
  const p = usePalette();
  const unread = !n.read_at;
  return (
    <ListRow
      onPress={() => open(n)}
      leading={
        <View>
          <Icon name={ICONS[n.kind]} color={unread ? p.text : p.muted} />
          {unread ? (
            <View
              accessibilityLabel="Unread"
              style={{ position: 'absolute', top: -2, right: -3, width: 7, height: 7, borderRadius: 4, backgroundColor: p.accent }}
            />
          ) : null}
        </View>
      }
      title={
        <Text style={[text.label, { color: unread ? p.text : p.text2, fontFamily: unread ? font.medium : font.regular }]} numberOfLines={2}>
          {n.title}
        </Text>
      }
      sub={n.body || undefined}
      trailing={<Text style={[text.meta, { color: p.muted, alignSelf: 'flex-start', marginTop: 2 }]}>{relative(n.created_at)}</Text>}
    />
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
      ) : inbox.loading ? null : (
        <Empty
          icon="notifications-off-outline"
          title="Nothing yet"
          body="Cancellations, room changes, announcements and new deadlines arrive here"
        />
      )}
    </Screen>
  );
}
