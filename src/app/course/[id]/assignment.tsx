import { addDays } from 'date-fns';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Form, useSubmit, WhenField } from '@/components/forms';
import { Banner, Button, Field, Screen, T } from '@/components/ui';
import { goBack } from '@/lib/nav';
import { addAssignment } from '@/lib/data';
import { isoDate, parseLocal } from '@/lib/dates';

export default function NewAssignment() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(isoDate(addDays(new Date(), 7)));
  const [time, setTime] = useState('23:59');

  const { busy, error, submit } = useSubmit(async () => {
    const due = parseLocal(date, time);
    if (!due) throw new Error('Enter the due date as YYYY-MM-DD and time as HH:MM.');
    if (due.getTime() < Date.now()) throw new Error('The due date is in the past.');
    await addAssignment(id, title, description, due);
    goBack(`/course/${id}`);
  });

  return (
    <Screen edges={['bottom']}>
      <Form>
        {error ? <Banner tone="danger">{error}</Banner> : null}
        <Field label="Title" value={title} onChangeText={setTitle} placeholder="Problem set 3" />
        <Field label="Details" value={description} onChangeText={setDescription} multiline placeholder="What to submit and where" />
        <WhenField label="Due" date={date} time={time} onDate={setDate} onTime={setTime} />
        <T variant="small" tone="muted">
          Students are notified now and reminded 24 hours before it is due.
        </T>
        <Button title="Post assignment" onPress={submit} loading={busy} disabled={!title.trim()} />
      </Form>
    </Screen>
  );
}
