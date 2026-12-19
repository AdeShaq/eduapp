import { useState } from 'react';

import { Banner, Button, Card, Empty, Row, Screen, T } from '@/components/ui';
import { useCachedQuery } from '@/lib/cache';
import { approveLecturer, pendingLecturers } from '@/lib/data';
import { relative } from '@/lib/dates';
import { errorMessage } from '@/lib/supabase';

export default function Admin() {
  const pending = useCachedQuery('admin-pending', pendingLecturers);
  const [error, setError] = useState<string | null>(null);

  return (
    <Screen edges={[]} refreshing={pending.refreshing} onRefresh={pending.refresh}>
      <T muted>Lecturers can create courses and edit timetables once approved.</T>
      {error ? <Banner tone="danger">{error}</Banner> : null}
      {pending.data?.length ? (
        pending.data.map((l) => (
          <Card key={l.id}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T variant="label">{l.full_name || 'Unnamed'}</T>
              <T variant="small" muted>
                signed up {relative(l.created_at)}
              </T>
            </Row>
            {l.department ? (
              <T variant="small" muted>
                {l.department}
              </T>
            ) : null}
            <Button
              title="Approve"
              icon="checkmark"
              onPress={() => approveLecturer(l.id).catch((e) => setError(errorMessage(e)))}
              style={{ marginTop: 8 }}
            />
          </Card>
        ))
      ) : pending.loading ? null : (
        <Empty icon="checkmark-done-outline" title="No one waiting" />
      )}
    </Screen>
  );
}
