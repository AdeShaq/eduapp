import { router } from 'expo-router';
import { useState } from 'react';

import { Banner, Button, Card, Empty, Field, Row, Screen, Section, T } from '@/components/ui';
import { canTeach, useMe } from '@/lib/auth';
import { useCachedQuery } from '@/lib/cache';
import { joinCourse, listCourses } from '@/lib/data';
import { errorMessage } from '@/lib/supabase';
import { space } from '@/theme';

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
      <T variant="title">Courses</T>

      {me.role === 'student' ? (
        <Card style={{ gap: space.md }}>
          <Field
            label="Join a course"
            hint="Your lecturer shares a 6-character code."
            value={code}
            onChangeText={(t) => setCode(t.toUpperCase())}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={6}
            placeholder="e.g. K7QM2X"
            error={error}
            onSubmitEditing={join}
          />
          <Button title="Join" onPress={join} loading={busy} disabled={code.trim().length !== 6} />
        </Card>
      ) : null}

      {teacher ? (
        <Row>
          <Button title="New course" icon="add" onPress={() => router.push('/course/new')} style={{ flex: 1 }} />
        </Row>
      ) : me.role === 'lecturer' ? (
        <Banner>You can create courses once an admin approves your lecturer account.</Banner>
      ) : null}

      <Section title={teacher ? 'Teaching' : 'Enrolled'}>
        {mine.length ? (
          mine.map((c) => (
            <Card key={c.id} stripe={c.color} onPress={() => router.push(`/course/${c.id}`)}>
              <T variant="small" muted>
                {c.code}
                {c.semester ? ` · ${c.semester}` : ''}
              </T>
              <T variant="heading">{c.title}</T>
              {!teacher && c.lecturer?.full_name ? (
                <T variant="small" muted>
                  {c.lecturer.full_name}
                </T>
              ) : null}
            </Card>
          ))
        ) : courses.loading ? null : (
          <Empty
            icon="book-outline"
            title={teacher ? 'No courses yet' : 'Not enrolled in anything yet'}
            body={teacher ? 'Create one and share its join code.' : me.role === 'student' ? 'Enter a join code above.' : undefined}
          />
        )}
      </Section>

      {others.length ? (
        <Section title="All courses">
          {others.map((c) => (
            <Card key={c.id} stripe={c.color} onPress={() => router.push(`/course/${c.id}`)}>
              <T variant="small" muted>
                {c.code} · {c.lecturer?.full_name}
              </T>
              <T variant="label">{c.title}</T>
            </Card>
          ))}
        </Section>
      ) : null}
    </Screen>
  );
}
