import { Link } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';

import { Banner, Button, Field, Screen, T } from '@/components/ui';
import { errorMessage, supabase } from '@/lib/supabase';
import { font, space, usePalette } from '@/theme';

export default function SignIn() {
  const p = usePalette();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) setError(errorMessage(error));
  }

  async function forgot() {
    if (!email.trim()) {
      setError('Enter your email first, then tap “Forgot password”.');
      return;
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
    if (error) setError(errorMessage(error));
    else setNotice('Check your email for a link to reset your password.');
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <View style={{ gap: space.xs, marginTop: space.xxl }}>
          <T variant="title">
            EduAPP
          </T>
          <T tone="secondary">Your timetable, class changes and deadlines in one place.</T>
        </View>

        <View style={{ gap: space.lg }}>
          {error ? <Banner tone="danger">{error}</Banner> : null}
          {notice ? <Banner tone="accent">{notice}</Banner> : null}
          <Field
            label="University email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            placeholder="you@university.edu"
          />
          <Field
            label="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="current-password"
            onSubmitEditing={submit}
          />
          <Button title="Sign in" onPress={submit} loading={busy} disabled={!email || !password} />
          <Button title="Forgot password" kind="ghost" onPress={forgot} />
        </View>

        <View style={{ alignItems: 'center', gap: space.xs }}>
          <T tone="secondary">New here?</T>
          <Link href="/sign-up" style={{ color: p.accent, fontFamily: font.medium, fontSize: 15, padding: space.sm }}>
            Create an account
          </Link>
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}
