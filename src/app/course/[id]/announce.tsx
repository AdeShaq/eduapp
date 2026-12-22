import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Form, useSubmit } from '@/components/forms';
import { Banner, Button, Field, Screen, T } from '@/components/ui';
import { goBack } from '@/lib/nav';
import { postAnnouncement } from '@/lib/data';

export default function Announce() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const { busy, error, submit } = useSubmit(async () => {
    await postAnnouncement(id, title, body);
    goBack(`/course/${id}`);
  });

  return (
    <Screen edges={['bottom']}>
      <Form>
        {error ? <Banner tone="danger">{error}</Banner> : null}
        <Field label="Title" value={title} onChangeText={setTitle} placeholder="Bring calculators on Thursday" />
        <Field label="Message" value={body} onChangeText={setBody} multiline />
        <T variant="small" tone="muted">
          Every enrolled student gets a push notification and an inbox message.
        </T>
        <Button title="Send to students" icon="send-outline" onPress={submit} loading={busy} disabled={!title.trim()} />
      </Form>
    </Screen>
  );
}
