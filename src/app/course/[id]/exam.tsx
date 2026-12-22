import { addDays } from 'date-fns';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Form, useSubmit } from '@/components/forms';
import { Banner, Button, Field, Row, Screen, T } from '@/components/ui';
import { goBack } from '@/lib/nav';
import { addExam } from '@/lib/data';
import { isoDate, parseLocal, validTime } from '@/lib/dates';

export default function NewExam() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [title, setTitle] = useState('Final exam');
  const [date, setDate] = useState(isoDate(addDays(new Date(), 30)));
  const [start, setStart] = useState('09:00');
  const [end, setEnd] = useState('12:00');
  const [venue, setVenue] = useState('');
  const [instructions, setInstructions] = useState('');

  const { busy, error, submit } = useSubmit(async () => {
    const startsAt = parseLocal(date, start);
    const endsAt = validTime(end) ? parseLocal(date, end) : null;
    if (!startsAt || !endsAt) throw new Error('Enter the date as YYYY-MM-DD and times as HH:MM.');
    if (endsAt <= startsAt) throw new Error('The exam must end after it starts.');
    if (startsAt.getTime() < Date.now()) throw new Error('The exam date is in the past.');
    await addExam({ courseId: id, title, startsAt, endsAt, venue, instructions });
    goBack(`/course/${id}`);
  });

  return (
    <Screen edges={['bottom']}>
      <Form>
        {error ? <Banner tone="danger">{error}</Banner> : null}
        <Field label="Title" value={title} onChangeText={setTitle} />
        <Field label="Date" value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" keyboardType="numbers-and-punctuation" mono />
        <Row style={{ alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <Field label="Starts" value={start} onChangeText={setStart} placeholder="HH:MM" keyboardType="numbers-and-punctuation" mono />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Ends" value={end} onChangeText={setEnd} placeholder="HH:MM" keyboardType="numbers-and-punctuation" mono />
          </View>
        </Row>
        <Field label="Venue" value={venue} onChangeText={setVenue} placeholder="Main Hall" />
        <Field label="Instructions" value={instructions} onChangeText={setInstructions} multiline placeholder="Bring student ID. No phones." />
        <T variant="small" tone="muted">
          Students see this in their exam timetable and are reminded a day and an hour before.
        </T>
        <Button title="Schedule exam" onPress={submit} loading={busy} disabled={!title.trim()} />
      </Form>
    </Screen>
  );
}
