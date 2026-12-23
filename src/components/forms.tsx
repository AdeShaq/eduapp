import { useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { errorMessage } from '@/lib/supabase';
import { space } from '@/theme';

import { Field, Row } from './ui';

/** Stacks inputs closer together than page sections. */
export function Form({ children }: { children: ReactNode }) {
  return <View style={{ gap: space.lg }}>{children}</View>;
}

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
        <Field
          label={`${label} date`}
          value={date}
          onChangeText={onDate}
          placeholder="YYYY-MM-DD"
          keyboardType="numbers-and-punctuation"
          mono
        />
      </View>
      <View style={{ flex: 2 }}>
        <Field label={`${label} time`} value={time} onChangeText={onTime} placeholder="HH:MM" keyboardType="numbers-and-punctuation" mono />
      </View>
    </Row>
  );
}

/** For a class held online: the meeting link students tap to join. */
export function LinkField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <Field
      label="Online link"
      value={value}
      onChangeText={onChange}
      placeholder="Zoom, Meet or Teams link (optional)"
      autoCapitalize="none"
      autoCorrect={false}
      keyboardType="url"
    />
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
