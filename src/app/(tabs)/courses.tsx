import { router } from 'expo-router';
import { useState } from 'react';
import { Platform } from 'react-native';

import { CodeInput } from '@/components/code-input';
import { toast } from '@/components/toast';
import { CourseStack } from '@/components/course-stack';
import { Banner, Button, Empty, Header, Screen, Section, Skeleton, T } from '@/components/ui';
import { canTeach, useMe } from '@/lib/auth';
import { useCachedQuery } from '@/lib/cache';
import { redeemCode } from '@/lib/codes';
import { listCourses } from '@/lib/data';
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
      const r = await redeemCode(code, 'join');
      setCode('');
      if (r.kind === 'join') {
        toast(`You joined ${r.course.code}`);
        router.push(`/course/${r.course.id}`);
      } else {
        toast('That was a check-in code. You’re checked in');
        router.push(`/session/${r.session.id}`);
      }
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
        action={teacher ? <Button title="New" icon="add" onPress={() => router.push('/course/new')} style={{ minHeight: 44 }} /> : null}
      />

      {me.role === 'lecturer' && !me.lecturer_approved ? (
        <Banner>You can create courses once an admin approves your lecturer account</Banner>
      ) : null}

      {mine.length ? (
        <CourseStack courses={mine} foot={(c) => (teacher ? c.semester : (c.lecturer?.full_name ?? c.semester))} />
      ) : courses.loading ? (
        <Skeleton height={96} />
      ) : (
        <Empty
          title={teacher ? 'No courses yet' : 'Not enrolled in any course'}
          body={
            teacher
              ? 'Create one, add its weekly classes and share the join code'
              : me.role === 'student'
                ? 'Join one below and its classes appear in your week'
                : undefined
          }
        />
      )}

      {me.role === 'student' ? (
        <Section title="Join a course">
          <T tone="secondary">Type the 6-character code from your lecturer, or scan their QR code</T>
          <CodeInput label="Course code" value={code} onChange={setCode} onSubmit={join} />
          {error ? <Banner tone="danger">{error}</Banner> : null}
          <Button title="Join course" onPress={join} loading={busy} disabled={code.length !== 6} containerStyle={{ marginTop: space.xs }} />
          {Platform.OS !== 'web' ? (
            <Button title="Scan QR code" icon="qr-code-outline" kind="secondary" onPress={() => router.push('/check-in?for=join')} />
          ) : null}
        </Section>
      ) : null}

      {others.length ? (
        <Section title="All courses">
          <CourseStack courses={others} foot={(c) => c.lecturer?.full_name ?? null} />
        </Section>
      ) : null}
    </Screen>
  );
}
