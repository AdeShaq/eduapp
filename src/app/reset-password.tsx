import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { Form, useSubmit } from '@/components/forms';
import { toast } from '@/components/toast';
import { Banner, Button, Field, Screen, T } from '@/components/ui';
import { MIN_PASSWORD, passwordProblem } from '@/lib/password';
import { authErrorMessage } from '@/lib/sign-in-guard';
import { supabase } from '@/lib/supabase';

/** Opened by the link in a password-reset email. */
export default function ResetPassword() {
  const { code, sb_flow_id: flowId } = useLocalSearchParams<{ code?: string; sb_flow_id?: string }>();
  const [state, setState] = useState<'checking' | 'ready' | 'invalid'>(code ? 'checking' : 'invalid');
  const [password, setPassword] = useState('');
  const used = useRef(false);

  useEffect(() => {
    if (!code || used.current) return;
    used.current = true; // The code works once.
    supabase.auth
      .exchangeCodeForSession(code, flowId ? { flowId } : undefined)
      .then(({ error }) => setState(error ? 'invalid' : 'ready'));
  }, [code, flowId]);

  const { busy, error, submit } = useSubmit(async () => {
    const problem = passwordProblem(password);
    if (problem) throw new Error(problem);
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw new Error(authErrorMessage(error) ?? error.message);
    // Whoever knew the old password should not stay signed in elsewhere.
    await supabase.auth.signOut({ scope: 'others' });
    toast('Password changed');
    router.replace('/');
  });

  if (state === 'checking') return <Screen edges={['bottom']}>{null}</Screen>;

  if (state === 'invalid') {
    return (
      <Screen edges={['bottom']}>
        <Banner tone="danger">
          This link has expired, was already used, or was asked for on another device. Ask for a new one on this device.
        </Banner>
        <Button title="Continue" onPress={() => router.replace('/')} />
      </Screen>
    );
  }

  return (
    <Screen edges={['bottom']}>
      <Form>
        <T tone="secondary">You’ll be signed out on your other devices.</T>
        {error ? <Banner tone="danger">{error}</Banner> : null}
        <Field
          label="New password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="new-password"
          hint={`At least ${MIN_PASSWORD} characters`}
          onSubmitEditing={submit}
        />
        <Button title="Change password" onPress={submit} loading={busy} disabled={!password} />
      </Form>
    </Screen>
  );
}
