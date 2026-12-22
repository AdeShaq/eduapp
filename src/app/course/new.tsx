import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Form, useSubmit } from '@/components/forms';
import { Banner, Button, Field, Icon, Label, Row, Screen } from '@/components/ui';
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
        <Field label="Course code" value={code} onChangeText={setCode} autoCapitalize="characters" placeholder="CSC 201" mono />
        <Field label="Title" value={title} onChangeText={setTitle} placeholder="Data Structures" />
        <Field label="Semester" value={semester} onChangeText={setSemester} placeholder="2026/27 First semester (optional)" />
        <View style={{ gap: space.sm }}>
          <Label>Colour on the timetable</Label>
          <Row>
            {COURSE_COLORS.map((c) => (
              <Pressable
                key={c}
                accessibilityLabel={`Colour ${c}`}
                accessibilityState={{ selected: c === color }}
                onPress={() => setColor(c)}
                style={{ width: 40, height: 40, borderRadius: radius.md, backgroundColor: c, alignItems: 'center', justifyContent: 'center' }}>
                {c === color ? <Icon name="checkmark" size={20} color="#fff" /> : null}
              </Pressable>
            ))}
          </Row>
        </View>
        <Button title="Create course" onPress={submit} loading={busy} disabled={!code.trim() || !title.trim()} />
      </Form>
    </Screen>
  );
}
