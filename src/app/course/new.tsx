import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Form, useSubmit } from '@/components/forms';
import { Press } from '@/components/motion';
import { Banner, Button, CourseTile, Field, Icon, Label, Row, Screen, T } from '@/components/ui';
import { useMe } from '@/lib/auth';
import { createCourse } from '@/lib/data';
import { COURSE_COLORS, radius, space } from '@/theme';

export default function NewCourse() {
  const me = useMe();
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [semester, setSemester] = useState('');
  const [color, setColor] = useState(COURSE_COLORS[0]);

  const { busy, error, submit } = useSubmit(async () => {
    const c = await createCourse({ code, title, semester, color, lecturerId: me.id });
    router.replace(`/course/${c.id}`);
  });

  return (
    <Screen edges={['bottom']}>
      <Form>
        {error ? <Banner tone="danger">{error}</Banner> : null}
        <Row style={{ gap: space.md }}>
          <CourseTile code={code || 'ABC 101'} color={color} size={64} />
          <T variant="small" tone="secondary" style={{ flex: 1 }}>
            This is how your course looks on students’ timetables
          </T>
        </Row>
        <Field label="Course code" value={code} onChangeText={setCode} autoCapitalize="characters" placeholder="CSC 201" mono />
        <Field label="Title" value={title} onChangeText={setTitle} placeholder="Data Structures" />
        <Field label="Semester" value={semester} onChangeText={setSemester} placeholder="2026/27 First semester (optional)" />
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
                {c === color ? <Icon name="checkmark" size={20} color="#fff" /> : null}
              </Press>
            ))}
          </Row>
        </View>
        <Button title="Create course" onPress={submit} loading={busy} disabled={!code.trim() || !title.trim()} />
      </Form>
    </Screen>
  );
}
