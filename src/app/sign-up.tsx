import * as Linking from 'expo-linking';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';

import { Banner, Button, Field, Label, Screen, Segmented, T } from '@/components/ui';
import { goBack } from '@/lib/nav';
import { MIN_PASSWORD, passwordProblem } from '@/lib/password';
import { authErrorMessage } from '@/lib/sign-in-guard';
import { errorMessage, supabase } from '@/lib/supabase';
import { space } from '@/theme';

export default function SignUp() {
  const [role, setRole] = useState<'student' | 'lecturer'>('student');
  const [fullName, setFullName] = useState('');
  const [department, setDepartment] = useState('');
  const [number, setNumber] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function submit() {
    const problem = passwordProblem(password);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError(null);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: Linking.createURL('/sign-in'),
        data: {
          full_name: fullName.trim(),
          role,
          department: department.trim() || null,
          student_number: (role === 'student' && number.trim()) || null,
        },
      },
    });
    setBusy(false);
    if (error) setError(authErrorMessage(error) ?? errorMessage(error));
    else if (!data.session) setDone(true); // email confirmation is on
  }

  if (done) {
    return (
      <Screen edges={[]}>
        <Banner tone="plain">Almost there. We sent a confirmation link to {email.trim()}. Open it, then sign in.</Banner>
        <Button title="Back to sign in" onPress={() => goBack('/sign-in')} />
      </Screen>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen edges={[]}>
        <View style={{ gap: space.lg }}>
          <View style={{ gap: 6 }}>
            <Label>I’m here to</Label>
            <Segmented
              options={[
                { label: 'Learn', value: 'student' },
                { label: 'Teach', value: 'lecturer' },
              ]}
              value={role}
              onChange={setRole}
            />
            {role === 'lecturer' ? (
              <T variant="small" tone="muted">
                An admin approves teaching accounts before you can create courses.
              </T>
            ) : null}
          </View>
          {error ? <Banner tone="danger">{error}</Banner> : null}
          <Field label="Full name" value={fullName} onChangeText={setFullName} autoComplete="name" />
          <Field label="Department" value={department} onChangeText={setDepartment} placeholder="Optional" />
          {role === 'student' ? (
            <Field
              label="Matric or student number"
              value={number}
              onChangeText={setNumber}
              placeholder="Optional"
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={40}
            />
          ) : null}
          <Field
            label="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
          />
          <Field
            label="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="new-password"
            hint={`At least ${MIN_PASSWORD} characters`}
          />
          <Button
            title="Create account"
            onPress={submit}
            loading={busy}
            disabled={!fullName.trim() || !email.trim() || !password}
          />
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}
