import { addDays } from 'date-fns';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Form, useSubmit, WhenField } from '@/components/forms';
import { Banner, Button, Field, Screen, Skeleton, T } from '@/components/ui';
import { useCachedQuery } from '@/lib/cache';
import { confirm } from '@/lib/confirm';
import { addAssignment, deleteAssignment, getAssignment, updateAssignment } from '@/lib/data';
import { hhmm, isoDate, parseLocal } from '@/lib/dates';
import { goBack } from '@/lib/nav';
import type { Assignment } from '@/lib/types';

/** Posts an assignment or, opened with `edit=<id>`, changes one. */
export default function AssignmentScreen() {
  const { id, edit } = useLocalSearchParams<{ id: string; edit?: string }>();
  const saved = useCachedQuery(edit ? `assignment-${edit}` : null, () => getAssignment(edit!));
  return (
    <>
      {edit ? <Stack.Screen options={{ title: 'Change assignment' }} /> : null}
      <Screen edges={['bottom']}>
        {edit && saved.error ? <Banner tone="danger">{saved.error}</Banner> : null}
        {!edit || saved.data ? <Editor courseId={id} saved={saved.data} /> : saved.loading ? <Skeleton /> : null}
      </Screen>
    </>
  );
}

function Editor({ courseId, saved }: { courseId: string; saved?: Assignment }) {
  const wasDue = saved ? new Date(saved.due_at) : null;
  const [title, setTitle] = useState(saved?.title ?? '');
  const [description, setDescription] = useState(saved?.description ?? '');
  const [date, setDate] = useState(isoDate(wasDue ?? addDays(new Date(), 7)));
  const [time, setTime] = useState(wasDue ? hhmm(wasDue) : '23:59');
  const back = () => goBack(`/course/${courseId}`);

  const { busy, error, submit } = useSubmit(async () => {
    const due = parseLocal(date, time);
    if (!due) throw new Error('Enter the due date as YYYY-MM-DD and time as HH:MM.');
    if (due.getTime() < Date.now()) throw new Error('The due date is in the past.');
    if (saved) await updateAssignment(saved.id, title, description, due);
    else await addAssignment(courseId, title, description, due);
    back();
  });
  const remove = useSubmit(async () => {
    await deleteAssignment(saved!.id);
    back();
  });
  const problem = error ?? remove.error;

  return (
    <Form>
      {problem ? <Banner tone="danger">{problem}</Banner> : null}
      <Field label="Title" value={title} onChangeText={setTitle} placeholder="Problem set 3" />
      <Field label="Details" value={description} onChangeText={setDescription} multiline placeholder="What to submit and where" />
      <WhenField label="Due" date={date} time={time} onDate={setDate} onTime={setTime} />
      <T variant="small" tone="muted">
        {saved ? 'Students are told about any change.' : 'Students are notified now and reminded 24 hours before it is due.'}
      </T>
      <Button title={saved ? 'Save and notify' : 'Post assignment'} onPress={submit} loading={busy} disabled={!title.trim()} />
      {saved ? (
        <Button
          title="Delete assignment"
          kind="danger"
          loading={remove.busy}
          onPress={() =>
            confirm('Delete this assignment?', 'Students are told they no longer need to hand it in.', 'Delete', remove.submit)
          }
        />
      ) : null}
    </Form>
  );
}
