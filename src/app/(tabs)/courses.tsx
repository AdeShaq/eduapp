import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { CodeInput } from '@/components/code-input';
import { toast } from '@/components/toast';
import { Banner, Button, Card, CourseTile, Empty, Header, List, ListRow, Screen, Section, Skeleton, T } from '@/components/ui';
import { canTeach, useMe } from '@/lib/auth';
import { useCachedQuery } from '@/lib/cache';
import { joinCourse, listCourses } from '@/lib/data';
import { errorMessage } from '@/lib/supabase';
import type { Course } from '@/lib/types';
import { font, space } from '@/theme';

function CourseRow({ c, showLecturer }: { c: Course; showLecturer: boolean }) {
  return (
    <ListRow
      onPress={() => router.push(`/course/${c.id}`)}
      leading={<CourseTile code={c.code} color={c.color} size={52} />}
      title={c.title}
      titleStyle={{ fontFamily: font.semibold, fontSize: 16 }}
      sub={[c.code, showLecturer ? c.lecturer?.full_name : null, c.semester].filter(Boolean).join(' · ')}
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
      toast(`You joined ${c.code}`);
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
        <Card style={{ gap: space.lg, padding: space.xl }}>
          <View style={{ gap: 2 }}>
            <T variant="heading">Join a course</T>
            <T variant="small" tone="secondary">
              Type the 6-character code your lecturer shared
            </T>
          </View>
          <CodeInput label="Course code" value={code} onChange={setCode} onSubmit={join} />
          {error ? <Banner tone="danger">{error}</Banner> : null}
          <Button title="Join course" onPress={join} loading={busy} disabled={code.length !== 6} />
        </Card>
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
        ) : courses.loading ? (
          <Skeleton />
        ) : (
          <Empty
            icon="book-outline"
            title={teacher ? 'No courses yet' : 'Not enrolled in any course'}
            body={teacher ? 'Create one, add its weekly classes and share the join code' : me.role === 'student' ? 'Join one above and its classes appear in your week' : undefined}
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
