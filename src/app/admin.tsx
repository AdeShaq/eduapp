import { useState } from 'react';

import { Banner, Button, Empty, List, ListRow, Screen, T } from '@/components/ui';
import { useCachedQuery } from '@/lib/cache';
import { approveLecturer, pendingLecturers } from '@/lib/data';
import { relative } from '@/lib/dates';
import { errorMessage } from '@/lib/supabase';

export default function Admin() {
  const pending = useCachedQuery('admin-pending', pendingLecturers);
  const [error, setError] = useState<string | null>(null);

  return (
    <Screen edges={[]} refreshing={pending.refreshing} onRefresh={pending.refresh}>
      <T tone="secondary">Approved lecturers can create courses and edit their timetables.</T>
      {error ? <Banner tone="danger">{error}</Banner> : null}
      {pending.data?.length ? (
        <List>
          {pending.data.map((l) => (
            <ListRow
              key={l.id}
              title={l.full_name || 'Unnamed'}
              sub={[l.department, `Signed up ${relative(l.created_at)}`].filter(Boolean).join(' · ')}
              trailing={
                <Button
                  title="Approve"
                  kind="secondary"
                  onPress={() => approveLecturer(l.id).catch((e) => setError(errorMessage(e)))}
                  style={{ minHeight: 36 }}
                />
              }
            />
          ))}
        </List>
      ) : pending.loading ? null : (
        <Empty icon="checkmark-done-outline" title="No one waiting" />
      )}
    </Screen>
  );
}
