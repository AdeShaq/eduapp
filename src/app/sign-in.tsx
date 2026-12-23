import { Link } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Logo } from '@/components/logo';
import { stock } from '@/components/material';
import { Enter } from '@/components/motion';
import { Banner, Button, Field, T } from '@/components/ui';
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
            <Button title="Sign in" onPress={submit} loading={busy} disabled={!email || !password} />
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
