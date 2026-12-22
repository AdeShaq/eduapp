import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { Banner, Button, CourseDot, Empty, Field, Header, List, ListRow, Screen, Section, text } from '@/components/ui';
import { canTeach, useMe } from '@/lib/auth';
import { useCachedQuery } from '@/lib/cache';
import { joinCourse, listCourses } from '@/lib/data';
import { errorMessage } from '@/lib/supabase';
import type { Course } from '@/lib/types';
import { font, space, usePalette } from '@/theme';

function CourseRow({ c, showLecturer }: { c: Course; showLecturer: boolean }) {
  const p = usePalette();
  return (
    <ListRow
      onPress={() => router.push(`/course/${c.id}`)}
      leading={<CourseDot color={c.color} />}
      title={
        <Text style={[text.label, { color: p.text }]} numberOfLines={2}>
          <Text style={{ fontFamily: font.monoMedium }}>{c.code}</Text>
          {'  '}
          {c.title}
        </Text>
      }
      sub={[showLecturer ? c.lecturer?.full_name : null, c.semester].filter(Boolean).join(' · ') || undefined}
      chevron
    />
  );
}

export default function Courses() {
  const me = useMe();
  const courses = useCachedQuery(`courses-${me.id}`, listCourses);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const teacher = canTeach(me);

  async function join() {
    setBusy(true);
    setError(null);
    try {
      const c = await joinCourse(code);
      setCode('');
      router.push(`/course/${c.id}`);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const mine = (courses.data ?? []).filter((c) => me.role !== 'admin' || c.lecturer_id === me.id);
  const others = me.role === 'admin' ? (courses.data ?? []).filter((c) => c.lecturer_id !== me.id) : [];

  return (
    <Screen refreshing={courses.refreshing} onRefresh={courses.refresh}>
      <Header
        title="Courses"
        sub={courses.data ? `${mine.length} ${teacher ? 'teaching' : 'enrolled'}` : undefined}
        action={teacher ? <Button title="New" icon="add" kind="secondary" onPress={() => router.push('/course/new')} style={{ minHeight: 36 }} /> : null}
      />

      {me.role === 'student' ? (
        <View style={{ gap: space.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.sm }}>
            <View style={{ flex: 1 }}>
              <Field
                label="Join with a course code"
                value={code}
                onChangeText={(t) => setCode(t.toUpperCase())}
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={6}
                placeholder="K7QM2X"
                mono
                onSubmitEditing={join}
              />
            </View>
            <Button title="Join" onPress={join} loading={busy} disabled={code.trim().length !== 6} />
          </View>
          {error ? <Banner tone="danger">{error}</Banner> : null}
        </View>
      ) : null}

      {me.role === 'lecturer' && !me.lecturer_approved ? (
        <Banner>You can create courses once an admin approves your lecturer account</Banner>
      ) : null}

      <Section title={teacher ? 'Teaching' : 'Enrolled'}>
        {mine.length ? (
          <List>
            {mine.map((c) => (
              <CourseRow key={c.id} c={c} showLecturer={!teacher} />
            ))}
          </List>
        ) : courses.loading ? null : (
          <Empty
            icon="book-outline"
            title={teacher ? 'No courses yet' : 'Not enrolled in any course'}
            body={teacher ? 'Create one, add its weekly classes and share the join code' : me.role === 'student' ? 'Enter the code your lecturer gave you' : undefined}
          />
        )}
      </Section>

      {others.length ? (
        <Section title="All courses">
          <List>
            {others.map((c) => (
              <CourseRow key={c.id} c={c} showLecturer />
            ))}
          </List>
        </Section>
      ) : null}
    </Screen>
  );
}
