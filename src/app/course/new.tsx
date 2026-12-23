import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Form, useSubmit } from '@/components/forms';
import { CourseCover } from '@/components/items';
import { Press } from '@/components/motion';
import { Banner, Button, Field, Icon, Label, Row, Screen, Skeleton } from '@/components/ui';
import { useMe } from '@/lib/auth';
import { useCachedQuery } from '@/lib/cache';
import { createCourse, getCourse, updateCourse } from '@/lib/data';
import { goBack } from '@/lib/nav';
import type { Course } from '@/lib/types';
import { cover, COURSE_COLORS, radius, space } from '@/theme';

/** Creates a course or, opened with `edit=<id>`, changes one. */
export default function CourseFormScreen() {
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const saved = useCachedQuery(edit ? `course-${edit}` : null, () => getCourse(edit!));
  return (
    <>
      {edit ? <Stack.Screen options={{ title: 'Edit course' }} /> : null}
      <Screen edges={['bottom']}>
        {edit && saved.error ? <Banner tone="danger">{saved.error}</Banner> : null}
        {!edit || saved.data ? <Editor saved={saved.data} /> : saved.loading ? <Skeleton /> : null}
      </Screen>
    </>
  );
}

function Editor({ saved }: { saved?: Course }) {
  const me = useMe();
  const [code, setCode] = useState(saved?.code ?? '');
  const [title, setTitle] = useState(saved?.title ?? '');
  const [semester, setSemester] = useState(saved?.semester ?? '');
  const [color, setColor] = useState(saved?.color ?? COURSE_COLORS[0]);

  const { busy, error, submit } = useSubmit(async () => {
    if (saved) {
      await updateCourse(saved.id, { code, title, semester, color });
      goBack(`/course/${saved.id}`);
      return;
    }
    const c = await createCourse({ code, title, semester, color, lecturerId: me.id });
    router.replace(`/course/${c.id}`);
  });

  return (
    <Form>
      {error ? <Banner tone="danger">{error}</Banner> : null}
      <CourseCover code={code || 'ABC 101'} title={title || 'Course title'} color={color} foot={semester} />
      <Field label="Course code" value={code} onChangeText={setCode} autoCapitalize="characters" placeholder="CSC 201" mono />
      <Field label="Title" value={title} onChangeText={setTitle} placeholder="Data Structures" />
      <Field
        label="Semester or term"
        value={semester}
        onChangeText={setSemester}
        placeholder="2026/27 First semester (optional)"
      />
      <View style={{ gap: space.sm }}>
        <Label>Colour on the timetable</Label>
        <Row>
          {COURSE_COLORS.map((c) => (
            <Press
              key={c}
              scaleTo={0.88}
              accessibilityLabel={`Colour ${c}`}
              accessibilityState={{ selected: c === color }}
              onPress={() => setColor(c)}
              style={{
                width: 44,
                height: 44,
                borderRadius: radius.md,
                backgroundColor: c,
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              {c === color ? <Icon name="checkmark" size={20} color={cover(c).ink} /> : null}
            </Press>
          ))}
        </Row>
      </View>
      <Button
        title={saved ? 'Save course' : 'Create course'}
        onPress={submit}
        loading={busy}
        disabled={!code.trim() || !title.trim()}
      />
    </Form>
  );
}
