import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';

import { IdCard } from '@/components/id-card';
import { ReminderSlider } from '@/components/reminder-slider';
import { toast } from '@/components/toast';
import { Banner, Button, Card, Empty, Field, List, ListRow, Screen, Section } from '@/components/ui';
import { useAuth, useMe } from '@/lib/auth';
import { clearCache } from '@/lib/cache';
import { deleteAccount, updateProfile } from '@/lib/data';
import { pushIsOn, registerForPush, sendSampleAlert, unregisterPush } from '@/lib/notifications';
import { authErrorMessage, formatWait, isWrongPassword, lockRemaining, recordFailure, recordSuccess } from '@/lib/sign-in-guard';
import { errorMessage, supabase } from '@/lib/supabase';
import { space } from '@/theme';

export default function Profile() {
  const me = useMe();
  const { session, signOut, refreshProfile } = useAuth();
  const [name, setName] = useState(me.full_name);
  const [department, setDepartment] = useState(me.department ?? '');
  const [number, setNumber] = useState(me.student_number ?? '');
  // Undefined until they ask to delete the account.
  const [password, setPassword] = useState<string>();
  const [deleting, setDeleting] = useState(false);
  // Undefined while checking.
  const [push, setPush] = useState<boolean | undefined>(undefined);
  useEffect(() => {
    pushIsOn().then(setPush, () => setPush(false));
  }, []);
  const [saving, setSaving] = useState(false);

  async function save(patch: Parameters<typeof updateProfile>[1]) {
    setSaving(true);
    try {
      await updateProfile(me.id, patch);
      await refreshProfile();
      toast('Saved');
    } catch (e) {
      toast(errorMessage(e), 'bad');
    } finally {
      setSaving(false);
    }
  }

  async function enablePush() {
    const problem = await registerForPush(me.id);
    setPush(!problem);
    toast(problem ?? 'Notifications are on', problem ? 'bad' : 'good');
  }

  async function sample() {
    try {
      await sendSampleAlert();
      toast('Coming in 5 seconds. Go to your home screen to see it');
    } catch (e) {
      toast(errorMessage(e), 'bad');
    }
  }

  async function out() {
    await unregisterPush(me.id);
    await clearCache();
    await signOut();
  }

  async function remove() {
    if (!password) return;
    setDeleting(true);
    try {
      // Wrong passwords here count with the ones on the sign-in screen.
      const wait = await lockRemaining();
      if (wait) throw new Error(`Too many wrong passwords. Try again in ${formatWait(wait)}.`);
      // The database only deletes an account whose password was typed in the last few minutes.
      const { error } = await supabase.auth.signInWithPassword({ email: session!.user.email!, password });
      if (isWrongPassword(error)) {
        await recordFailure();
        throw new Error('That password is wrong.');
      }
      if (error) throw new Error(authErrorMessage(error) ?? errorMessage(error));
      await recordSuccess();
      await deleteAccount();
    } catch (e) {
      toast(errorMessage(e), 'bad');
      setDeleting(false);
      return;
    }
    await out();
  }

  const pending = me.role === 'lecturer' && !me.lecturer_approved;
  const roleLabel = { student: 'Student', lecturer: pending ? 'Teaching, pending' : 'Teaching', admin: 'Admin' }[me.role];

  return (
    <Screen>
      <IdCard name={me.full_name} role={roleLabel} department={me.department} email={session?.user.email} />

      <Section title="Notifications">
        {Platform.OS === 'web' ? (
          <Empty title="Alerts arrive on your phone" body="Open Attenda on your phone to turn them on" />
        ) : (
          <List>
            <ListRow
              title={push ? 'On for this phone' : push === false ? 'Off for this phone' : 'Checking'}
              sub={
                push === false
                  ? 'Turn them on to hear about cancelled or moved classes'
                  : 'Class changes, announcements, deadlines and exams'
              }
              trailing={push === false ? <Button title="Turn on" onPress={enablePush} style={{ minHeight: 44 }} /> : null}
            />
            {push ? <ListRow title="Send me a sample" sub="See what an alert looks like" onPress={sample} chevron /> : null}
          </List>
        )}
        <View style={{ marginTop: space.md }}>
          <ReminderSlider value={me.reminder_minutes} onChange={(v) => save({ reminder_minutes: v })} />
        </View>
      </Section>

      <Section title="Details">
        <Card style={{ gap: space.lg }}>
          <Field label="Full name" value={name} onChangeText={setName} />
          <Field label="Department" value={department} onChangeText={setDepartment} placeholder="Optional" />
          {me.role === 'student' ? (
            <Field
              label="Matric or student number"
              value={number}
              onChangeText={setNumber}
              placeholder="Optional"
              hint="Shown next to your name on attendance registers"
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={40}
            />
          ) : null}
          <Button
            title="Save details"
            kind="secondary"
            loading={saving}
            disabled={
              !name.trim() ||
              (name.trim() === me.full_name &&
                department.trim() === (me.department ?? '') &&
                number.trim() === (me.student_number ?? ''))
            }
            onPress={() =>
              save({ full_name: name.trim(), department: department.trim() || null, student_number: number.trim() || null })
            }
          />
        </Card>
      </Section>

      {me.role === 'admin' ? (
        <Section title="Admin">
          <List>
            <ListRow
              title="Teaching accounts"
              sub="Approve who can create courses, or withdraw it"
              onPress={() => router.push('/admin')}
              chevron
            />
          </List>
        </Section>
      ) : null}

      <List>
        <ListRow title="How Attenda works" sub="A quick look at the main ideas" onPress={() => router.push('/welcome')} chevron />
      </List>

      <View>
        <Button title="Sign out" kind="secondary" onPress={out} />
        {me.role !== 'admin' && password === undefined ? (
          <Button title="Delete account" kind="ghost" onPress={() => setPassword('')} containerStyle={{ marginTop: space.md }} />
        ) : null}
      </View>

      {password !== undefined ? (
        <Section title="Delete your account">
          <Card>
            <Banner tone="danger">
              Your profile, attendance and inbox are deleted for good, and you leave every course. This can’t be undone.
            </Banner>
            <Field
              label="Your password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete="current-password"
            />
            <Button title="Delete for good" kind="danger" loading={deleting} disabled={!password} onPress={remove} />
            <Button title="Keep my account" kind="secondary" onPress={() => setPassword(undefined)} />
          </Card>
        </Section>
      ) : null}
    </Screen>
  );
}
