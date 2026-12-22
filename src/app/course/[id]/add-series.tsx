import { addWeeks } from 'date-fns';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Form, useSubmit } from '@/components/forms';
import { Banner, Button, Field, Label, Row, Screen, Segmented, T } from '@/components/ui';
import { goBack } from '@/lib/nav';
import { addSeries } from '@/lib/data';
import { isoDate, validDate, validTime, WEEKDAYS } from '@/lib/dates';
import type { SessionKind } from '@/lib/types';

const pad = (t: string) => t.trim().padStart(5, '0');

export default function AddSeries() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [kind, setKind] = useState<SessionKind>('lecture');
  const [weekday, setWeekday] = useState(1);
  const [start, setStart] = useState('09:00');
  const [end, setEnd] = useState('11:00');
  const [location, setLocation] = useState('');
  const [startsOn, setStartsOn] = useState(isoDate(new Date()));
  const [endsOn, setEndsOn] = useState(isoDate(addWeeks(new Date(), 13)));

  const { busy, error, submit } = useSubmit(async () => {
    if (!validTime(start) || !validTime(end)) throw new Error('Times must look like 09:00.');
    if (pad(end) <= pad(start)) throw new Error('The class must end after it starts.');
    if (!validDate(startsOn) || !validDate(endsOn)) throw new Error('Dates must look like 2027-01-15.');
    if (endsOn < startsOn) throw new Error('The last week must be after the first.');
    await addSeries({ courseId: id, kind, weekday, startTime: pad(start), endTime: pad(end), location, startsOn, endsOn });
    goBack(`/course/${id}`);
  });

  return (
    <Screen edges={['bottom']}>
      <Form>
        {error ? <Banner tone="danger">{error}</Banner> : null}
        <View style={{ gap: 6 }}>
          <Label>Type</Label>
          <Segmented
            options={[
              { label: 'Lecture', value: 'lecture' },
              { label: 'Tutorial', value: 'tutorial' },
              { label: 'Lab', value: 'lab' },
              { label: 'Seminar', value: 'seminar' },
            ]}
            value={kind}
            onChange={setKind}
          />
        </View>
        <View style={{ gap: 6 }}>
          <Label>Day</Label>
          <Segmented options={WEEKDAYS.map((d, i) => ({ label: d, value: i + 1 }))} value={weekday} onChange={setWeekday} />
        </View>
        <Row style={{ alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <Field label="Starts" value={start} onChangeText={setStart} placeholder="09:00" mono keyboardType="numbers-and-punctuation" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Ends" value={end} onChangeText={setEnd} placeholder="11:00" mono keyboardType="numbers-and-punctuation" />
          </View>
        </Row>
        <Field label="Room" value={location} onChangeText={setLocation} placeholder="Lecture Theatre 2" />
        <Row style={{ alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <Field label="First week" value={startsOn} onChangeText={setStartsOn} placeholder="YYYY-MM-DD" keyboardType="numbers-and-punctuation" mono />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Last week" value={endsOn} onChangeText={setEndsOn} placeholder="YYYY-MM-DD" keyboardType="numbers-and-punctuation" mono />
          </View>
        </Row>
        <T variant="small" tone="muted">
          Creates one class every {WEEKDAYS[weekday - 1]} between these dates. You can change or cancel single classes
          later.
        </T>
        <Button title="Add to timetable" onPress={submit} loading={busy} />
      </Form>
    </Screen>
  );
}
