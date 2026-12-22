import { useState } from 'react';
import { View } from 'react-native';

import { errorMessage } from '@/lib/supabase';

import { Field, Row } from './ui';

/** Date + time typed as YYYY-MM-DD and HH:MM: works the same on iOS, Android and web. */
export function WhenField({
  label,
  date,
  time,
  onDate,
  onTime,
}: {
  label: string;
  date: string;
  time: string;
  onDate: (v: string) => void;
  onTime: (v: string) => void;
}) {
  return (
    <Row style={{ alignItems: 'flex-start' }}>
      <View style={{ flex: 3 }}>
        <Field label={`${label} date`} value={date} onChangeText={onDate} placeholder="YYYY-MM-DD" keyboardType="numbers-and-punctuation" mono />
      </View>
      <View style={{ flex: 2 }}>
        <Field label={`${label} time`} value={time} onChangeText={onTime} placeholder="HH:MM" keyboardType="numbers-and-punctuation" mono />
      </View>
    </Row>
  );
}

/** Wraps a submit handler with busy and error state. */
export function useSubmit(fn: () => Promise<void>) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, setError, submit };
}
