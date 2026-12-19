import { useState } from 'react';
import { View } from 'react-native';

import { errorMessage } from '@/lib/supabase';
import { space, usePalette } from '@/theme';

import { Field, Row, T } from './ui';

/** Date + time typed as YYYY-MM-DD and HH:MM: works the same on iOS, Android and web. */
export function WhenField({
  label,
  date,
  time,
  onDate,
  onTime,
  error,
}: {
  label: string;
  date: string;
  time: string;
  onDate: (v: string) => void;
  onTime: (v: string) => void;
  error?: string | null;
}) {
  const p = usePalette();
  return (
    <View style={{ gap: space.xs }}>
      <T variant="label">{label}</T>
      <Row style={{ alignItems: 'flex-start' }}>
        <View style={{ flex: 3 }}>
          <Field label="Date" value={date} onChangeText={onDate} placeholder="YYYY-MM-DD" keyboardType="numbers-and-punctuation" />
        </View>
        <View style={{ flex: 2 }}>
          <Field label="Time" value={time} onChangeText={onTime} placeholder="HH:MM" keyboardType="numbers-and-punctuation" />
        </View>
      </Row>
      {error ? (
        <T variant="small" color={p.danger}>
          {error}
        </T>
      ) : null}
    </View>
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
