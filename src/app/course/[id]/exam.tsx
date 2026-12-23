import { addDays } from 'date-fns';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Form, useSubmit } from '@/components/forms';
import { Banner, Button, Field, Row, Screen, Skeleton, T } from '@/components/ui';
import { useCachedQuery } from '@/lib/cache';
import { confirm } from '@/lib/confirm';
import { addExam, deleteExam, getExam, updateExam } from '@/lib/data';
import { hhmm, isoDate, parseLocal, validTime } from '@/lib/dates';
import { goBack } from '@/lib/nav';
import type { Exam } from '@/lib/types';

/** Schedules an exam or, opened with `edit=<id>`, changes one. */
export default function ExamScreen() {
  const { id, edit } = useLocalSearchParams<{ id: string; edit?: string }>();
  const saved = useCachedQuery(edit ? `exam-${edit}` : null, () => getExam(edit!));
  return (
    <>
      {edit ? <Stack.Screen options={{ title: 'Change exam' }} /> : null}
      <Screen edges={['bottom']}>
        {edit && saved.error ? <Banner tone="danger">{saved.error}</Banner> : null}
        {!edit || saved.data ? <Editor courseId={id} saved={saved.data} /> : saved.loading ? <Skeleton /> : null}
      </Screen>
    </>
  );
}

function Editor({ courseId, saved }: { courseId: string; saved?: Exam }) {
  const was = saved ? { start: new Date(saved.starts_at), end: new Date(saved.ends_at) } : null;
  const [title, setTitle] = useState(saved?.title ?? 'Final exam');
  const [date, setDate] = useState(isoDate(was?.start ?? addDays(new Date(), 30)));
  const [start, setStart] = useState(was ? hhmm(was.start) : '09:00');
  const [end, setEnd] = useState(was ? hhmm(was.end) : '12:00');
  const [venue, setVenue] = useState(saved?.venue ?? '');
  const [instructions, setInstructions] = useState(saved?.instructions ?? '');
  const back = () => goBack(`/course/${courseId}`);

  const { busy, error, submit } = useSubmit(async () => {
    const startsAt = parseLocal(date, start);
    const endsAt = validTime(end) ? parseLocal(date, end) : null;
    if (!startsAt || !endsAt) throw new Error('Enter the date as YYYY-MM-DD and times as HH:MM.');
    if (endsAt <= startsAt) throw new Error('The exam must end after it starts.');
    if (startsAt.getTime() < Date.now()) throw new Error('The exam date is in the past.');
    const exam = { title, startsAt, endsAt, venue, instructions };
    if (saved) await updateExam(saved.id, exam);
    else await addExam(courseId, exam);
    back();
  });
  const remove = useSubmit(async () => {
    await deleteExam(saved!.id);
    back();
  });
  const problem = error ?? remove.error;

  return (
    <Form>
      {problem ? <Banner tone="danger">{problem}</Banner> : null}
      <Field label="Title" value={title} onChangeText={setTitle} />
      <Field
        label="Date"
        value={date}
        onChangeText={setDate}
        placeholder="YYYY-MM-DD"
        keyboardType="numbers-and-punctuation"
        mono
      />
      <Row style={{ alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}>
          <Field
            label="Starts"
            value={start}
            onChangeText={setStart}
            placeholder="HH:MM"
            keyboardType="numbers-and-punctuation"
            mono
          />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Ends" value={end} onChangeText={setEnd} placeholder="HH:MM" keyboardType="numbers-and-punctuation" mono />
        </View>
      </Row>
      <Field label="Venue" value={venue} onChangeText={setVenue} placeholder="Main Hall" />
      <Field
        label="Instructions"
        value={instructions}
        onChangeText={setInstructions}
        multiline
        placeholder="Bring student ID. No phones."
      />
      <T variant="small" tone="muted">
        {saved
          ? 'Students are told about any change.'
          : 'Students see this in their exam timetable and are reminded a day and an hour before.'}
      </T>
      <Button title={saved ? 'Save and notify' : 'Schedule exam'} onPress={submit} loading={busy} disabled={!title.trim()} />
      {saved ? (
        <Button
          title="Delete exam"
          kind="danger"
          loading={remove.busy}
          onPress={() =>
            confirm('Delete this exam?', 'It leaves the exam timetable and students are told.', 'Delete', remove.submit)
          }
        />
      ) : null}
    </Form>
  );
}
