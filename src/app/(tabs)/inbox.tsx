import { router } from 'expo-router';
import { View } from 'react-native';

import { Button, Card, Empty, Ionicons, Row, Screen, T, type IconName } from '@/components/ui';
import { useMe } from '@/lib/auth';
import { useCachedQuery } from '@/lib/cache';
import { listInbox, markAllRead, markRead } from '@/lib/data';
import { relative } from '@/lib/dates';
import type { InboxItem, NotificationKind } from '@/lib/types';
import { space, usePalette } from '@/theme';

const ICONS: Record<NotificationKind, IconName> = {
  class_changed: 'swap-horizontal',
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

export default function Inbox() {
  const me = useMe();
  const p = usePalette();
  const inbox = useCachedQuery(`inbox-${me.id}`, listInbox);
  const unread = (inbox.data ?? []).filter((n) => !n.read_at).length;

  return (
    <Screen refreshing={inbox.refreshing} onRefresh={inbox.refresh}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T variant="title">Inbox</T>
        {unread ? <Button title="Mark all read" kind="ghost" onPress={() => markAllRead().catch(() => {})} /> : null}
      </Row>

      <View style={{ gap: space.sm }}>
        {inbox.data?.length ? (
          inbox.data.map((n) => (
            <Card key={n.id} onPress={() => open(n)} style={!n.read_at && { borderColor: p.accent }}>
              <Row style={{ alignItems: 'flex-start', gap: space.md }}>
                <Ionicons name={ICONS[n.kind]} size={20} color={n.read_at ? p.muted : p.accent} style={{ marginTop: 2 }} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <T variant="label" style={{ flex: 1 }}>
                      {n.title}
                    </T>
                    <T variant="small" muted>
                      {relative(n.created_at)}
                    </T>
                  </Row>
                  {n.body ? (
                    <T variant="small" muted>
                      {n.body}
                    </T>
                  ) : null}
                </View>
              </Row>
            </Card>
          ))
        ) : inbox.loading ? null : (
          <Empty
            icon="notifications-off-outline"
            title="All quiet"
            body="Cancellations, room changes, announcements and new deadlines show up here."
          />
        )}
      </View>
    </Screen>
  );
}
