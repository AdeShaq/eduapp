import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';

import { IdCard } from '@/components/id-card';
import { ReminderSlider } from '@/components/reminder-slider';
import { toast } from '@/components/toast';
import { Button, Card, Empty, Field, List, ListRow, Screen, Section } from '@/components/ui';
import { useAuth, useMe } from '@/lib/auth';
import { clearCache } from '@/lib/cache';
import { updateProfile } from '@/lib/data';
import { pushIsOn, registerForPush, sendSampleAlert, unregisterPush } from '@/lib/notifications';
import { errorMessage } from '@/lib/supabase';
import { space } from '@/theme';

export default function Profile() {
  const me = useMe();
  const { session, signOut, refreshProfile } = useAuth();
  const [name, setName] = useState(me.full_name);
  const [department, setDepartment] = useState(me.department ?? '');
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

  const pending = me.role === 'lecturer' && !me.lecturer_approved;
  const roleLabel = { student: 'Student', lecturer: pending ? 'Lecturer, pending' : 'Lecturer', admin: 'Admin' }[me.role];

  return (
    <Screen>
      <IdCard name={me.full_name} role={roleLabel} department={me.department} email={session?.user.email} />

      <Section title="Notifications">
        {Platform.OS === 'web' ? (
          <Empty title="Alerts arrive on your phone" body="Open EduAPP on your phone to turn them on" />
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
          <Button
            title="Save details"
            kind="secondary"
            loading={saving}
            disabled={name.trim() === me.full_name && department.trim() === (me.department ?? '')}
            onPress={() => save({ full_name: name.trim(), department: department.trim() || null })}
          />
        </Card>
      </Section>

      {me.role === 'admin' ? (
        <Section title="Admin">
          <List>
            <ListRow
              title="Lecturer approvals"
              sub="Approve lecturer accounts so they can create courses"
              onPress={() => router.push('/admin')}
              chevron
            />
          </List>
        </Section>
      ) : null}

      <List>
        <ListRow title="How EduAPP works" sub="A quick look at the main ideas" onPress={() => router.push('/welcome')} chevron />
      </List>

      <View>
        <Button title="Sign out" kind="danger" onPress={out} />
      </View>
    </Screen>
  );
}
