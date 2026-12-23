import { useState } from 'react';
import { View } from 'react-native';

import { Banner, Button, Empty, List, ListRow, Row, Screen, Section, Skeleton, T } from '@/components/ui';
import { useCachedQuery } from '@/lib/cache';
import { confirm } from '@/lib/confirm';
import { listLecturers, makeStudent, setLecturerApproved } from '@/lib/data';
import { relative } from '@/lib/dates';
import { errorMessage } from '@/lib/supabase';
import type { LecturerAccount } from '@/lib/types';
import { space } from '@/theme';

export default function Admin() {
  const lecturers = useCachedQuery('admin-lecturers', listLecturers);
  const [error, setError] = useState<string | null>(null);
  const run = (change: Promise<unknown>) => {
    setError(null);
    change.catch((e) => setError(errorMessage(e)));
  };
  const waiting = lecturers.data?.filter((l) => !l.lecturer_approved) ?? [];
  const approved = lecturers.data?.filter((l) => l.lecturer_approved) ?? [];

  const who = (l: LecturerAccount) => ({
    title: l.full_name || 'Unnamed',
    sub: [l.email, l.department, `signed up ${relative(l.created_at)}`].filter(Boolean).join(', '),
  });

  return (
    <Screen edges={[]} refreshing={lecturers.refreshing} onRefresh={lecturers.refresh}>
      <T tone="secondary">
        Approved people can create courses and change their timetables. Check the email address is really theirs.
      </T>
      {error || lecturers.error ? <Banner tone="danger">{error ?? lecturers.error}</Banner> : null}
      {!lecturers.data ? (
        lecturers.loading ? (
          <Skeleton />
        ) : null
      ) : (
        <>
          <Section title="Waiting">
            {waiting.length ? (
              <List>
                {waiting.map((l) => (
                  <View key={l.id} style={{ paddingBottom: space.md }}>
                    <ListRow {...who(l)} />
                    <Row>
                      <Button title="Approve" containerStyle={{ flex: 1 }} onPress={() => run(setLecturerApproved(l.id, true))} />
                      <Button
                        title="Make student"
                        kind="secondary"
                        containerStyle={{ flex: 1 }}
                        onPress={() =>
                          confirm(
                            'Make this a student account?',
                            `${who(l).title} can then join courses, but not create them.`,
                            'Make student',
                            () => run(makeStudent(l.id)),
                          )
                        }
                      />
                    </Row>
                  </View>
                ))}
              </List>
            ) : (
              <Empty title="No one waiting" />
            )}
          </Section>
          {approved.length ? (
            <Section title="Approved">
              <List>
                {approved.map((l) => (
                  <ListRow
                    key={l.id}
                    {...who(l)}
                    trailing={
                      <Button
                        title="Withdraw"
                        kind="secondary"
                        style={{ minHeight: 40 }}
                        onPress={() =>
                          confirm(
                            'Withdraw approval?',
                            `${who(l).title} can no longer create courses or change the ones they have. Their students keep the timetable.`,
                            'Withdraw',
                            () => run(setLecturerApproved(l.id, false)),
                          )
                        }
                      />
                    }
                  />
                ))}
              </List>
            </Section>
          ) : null}
        </>
      )}
    </Screen>
  );
}
