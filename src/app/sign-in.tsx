import * as Linking from 'expo-linking';
import { Link } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Logo } from '@/components/logo';
import { stock } from '@/components/material';
import { Enter } from '@/components/motion';
import { Banner, Button, Field, T } from '@/components/ui';
import { attemptsLeft, authErrorMessage, formatWait, isWrongPassword, lockRemaining, recordFailure, recordSuccess } from '@/lib/sign-in-guard';
import { errorMessage, supabase } from '@/lib/supabase';
import { BRAND, font, space, usePalette } from '@/theme';

export default function SignIn() {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [lockLeft, setLockLeft] = useState(0);
  const locked = lockLeft > 0;

  // Pick up a pause that is still running, and count it down.
  useEffect(() => {
    lockRemaining().then(setLockLeft);
  }, []);
  useEffect(() => {
    if (!locked) return;
    const t = setInterval(() => lockRemaining().then(setLockLeft), 1000);
    return () => clearInterval(t);
  }, [locked]);

  async function submit() {
    if ((await lockRemaining()) > 0) return;
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (!error) {
      await recordSuccess();
      return;
    }
    const message = authErrorMessage(error) ?? errorMessage(error);
    if (isWrongPassword(error)) {
      const wait = await recordFailure();
      const left = await attemptsLeft();
      setLockLeft(await lockRemaining());
      setError(
        wait > 0
          ? `${message} For your security, sign-in is paused for ${formatWait(wait)}.`
          : left <= 2
            ? `${message} ${left} attempt${left === 1 ? '' : 's'} left before a short pause.`
            : message,
      );
    } else {
      setError(message);
    }
  }

  async function forgot() {
    if (!email.trim()) {
      setError('Enter your email first, then tap “Forgot password”.');
      return;
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: Linking.createURL('/reset-password'),
    });
    if (error) setError(authErrorMessage(error) ?? errorMessage(error));
    else setNotice('If that email has an account, a reset link is on its way. Open it on this device.');
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StatusBar style="light" />
      <ScrollView
        style={{ backgroundColor: p.bg }}
        contentContainerStyle={{ flexGrow: 1 }}
        keyboardShouldPersistTaps="handled"
        bounces={false}>
        <View style={[styles.top, { paddingTop: insets.top + 64 }]}>
          <View style={styles.column}>
            <Logo size={64} />
            <Enter index={2} style={{ gap: 4 }}>
              <T variant="title" color="#FFFFFF" style={{ fontSize: 72, lineHeight: 72 }}>
                EduAPP
              </T>
              <T color="#FFFFFF" style={{ fontSize: 18, lineHeight: 25 }}>
                Every class, every change, in your pocket
              </T>
            </Enter>
          </View>
        </View>
        <Enter index={3} style={[styles.column, styles.form, { paddingBottom: insets.bottom + space.xxl }]}>
          <View style={{ gap: space.lg }}>
            {error ? <Banner tone="danger">{error}</Banner> : null}
            {notice ? <Banner tone="plain">{notice}</Banner> : null}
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
            <Button
              title={locked ? `Try again in ${formatWait(lockLeft)}` : 'Sign in'}
              onPress={submit}
              loading={busy}
              disabled={!email || !password || locked}
            />
            <Button title="Forgot password" kind="ghost" onPress={forgot} />
          </View>

          <View style={{ alignItems: 'center', gap: space.xs }}>
            <T tone="secondary">New here?</T>
            <Link
              href="/sign-up"
              style={{ color: p.text, fontFamily: font.semibold, fontSize: 16, textDecorationLine: 'underline', padding: space.sm }}>
              Create an account
            </Link>
          </View>
        </Enter>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  top: { ...stock(BRAND, 'high'), paddingBottom: 40, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  column: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: space.xxl, gap: space.xxl },
  form: { paddingTop: space.xxxl },
});
