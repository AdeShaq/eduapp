import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Badge, Banner, Button, Empty, Field, List, ListRow, Screen, Skeleton, T } from '@/components/ui';
import { useCachedQuery } from '@/lib/cache';
import { courseRegister, getCourse } from '@/lib/data';
import { shareText } from '@/lib/share';
import type { Register } from '@/lib/types';

const SHOWN = 100;
const percent = (attended: number, held: number) => (held ? `${Math.round((attended / held) * 100)}%` : '–');

/** Columns split by tabs, so pasting into Excel or Google Sheets fills the cells. */
function asTable(code: string, r: Register) {
  // Names are typed by students. A leading = or + would run as a formula in a spreadsheet.
  const cell = (s: string) => s.replace(/\s+/g, ' ').replace(/^(?=[=+\-@])/, "'");
  return [
    `${code} attendance, ${r.held} classes held`,
    ['Name', 'Student number', 'Attended', 'Percent'].join('\t'),
    ...r.students.map((s) => [cell(s.name), cell(s.number ?? ''), s.attended, percent(s.attended, r.held)].join('\t')),
  ].join('\n');
}

export default function RegisterScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const course = useCachedQuery(`course-${id}`, () => getCourse(id));
  const register = useCachedQuery(`register-${id}`, () => courseRegister(id));
  const [search, setSearch] = useState('');
  const r = register.data;
  const wanted = search.trim().toLowerCase();
  const found = r?.students.filter((s) => `${s.name} ${s.number ?? ''}`.toLowerCase().includes(wanted)) ?? [];

  return (
    <Screen edges={['bottom']} refreshing={register.refreshing} onRefresh={register.refresh}>
      {register.error ? <Banner tone="danger">{register.error}</Banner> : null}
      {!r ? (
        register.loading ? (
          <Skeleton rows={5} />
        ) : null
      ) : !r.students.length ? (
        <Empty title="No students yet" body="Share the join code, and everyone who joins is listed here" />
      ) : (
        <>
          <T tone="secondary">
            {r.held
              ? `Counted over the ${r.held} class${r.held === 1 ? '' : 'es'} where attendance was taken.`
              : 'No attendance has been taken yet. Open a class and start check-in.'}
          </T>
          <Button
            title="Share register"
            icon="share-outline"
            kind="secondary"
            onPress={() => shareText(asTable(course.data?.code ?? 'Course', r))}
          />
          <Field
            label="Find a student"
            value={search}
            onChangeText={setSearch}
            placeholder="Name or student number"
            autoCorrect={false}
          />
          {found.length ? (
            <List>
              {found.slice(0, SHOWN).map((s) => (
                <ListRow
                  key={s.id}
                  title={s.name || 'Student'}
                  sub={[s.number, r.held ? `${s.attended} of ${r.held}` : null].filter(Boolean).join(', ') || undefined}
                  trailing={<Badge label={percent(s.attended, r.held)} />}
                />
              ))}
            </List>
          ) : (
            <Empty title="No one by that name or number" />
          )}
          {found.length > SHOWN ? (
            <T variant="small" tone="secondary">
              Showing {SHOWN} of {found.length}. Search to find the others, or share the register to get everyone.
            </T>
          ) : null}
        </>
      )}
    </Screen>
  );
}
