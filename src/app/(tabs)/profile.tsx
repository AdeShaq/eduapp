import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, View } from 'react-native';

import { Badge, Banner, Button, Card, Field, Row, Screen, Section, Segmented, T } from '@/components/ui';
import { useAuth, useMe } from '@/lib/auth';
import { clearCache } from '@/lib/cache';
import { updateProfile } from '@/lib/data';
import { registerForPush, unregisterPush } from '@/lib/notifications';
import { errorMessage } from '@/lib/supabase';
import { space } from '@/theme';

const REMINDER_OPTIONS = [
  { label: 'Off', value: 0 },
  { label: '10 min', value: 10 },
  { label: '15 min', value: 15 },
  { label: '30 min', value: 30 },
  { label: '1 h', value: 60 },
];

export default function Profile() {
  const me = useMe();
  const { session, signOut, refreshProfile } = useAuth();
  const [name, setName] = useState(me.full_name);
  const [department, setDepartment] = useState(me.department ?? '');
  const [msg, setMsg] = useState<{ tone: 'accent' | 'danger' | 'warn'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  async function save(patch: Parameters<typeof updateProfile>[1]) {
    setSaving(true);
    try {
      await updateProfile(me.id, patch);
      await refreshProfile();
      setMsg({ tone: 'accent', text: 'Saved.' });
    } catch (e) {
      setMsg({ tone: 'danger', text: errorMessage(e) });
    } finally {
      setSaving(false);
    }
  }

  async function testPush() {
    const problem = await registerForPush(me.id);
    setMsg(problem ? { tone: 'warn', text: problem } : { tone: 'accent', text: 'This device will get push notifications.' });
  }

  async function out() {
    await unregisterPush(me.id);
    await clearCache();
    await signOut();
  }

  const roleLabel =
    me.role === 'lecturer' ? (me.lecturer_approved ? 'Lecturer' : 'Lecturer · pending approval') : me.role === 'admin' ? 'Admin' : 'Student';

  return (
    <Screen>
      <View style={{ gap: space.xs }}>
        <T variant="title">{me.full_name || 'Profile'}</T>
        <Row>
          <Badge label={roleLabel} tone={me.role === 'lecturer' && !me.lecturer_approved ? 'warn' : 'accent'} />
          <T variant="small" muted>
            {session?.user.email}
          </T>
        </Row>
      </View>

      {msg ? <Banner tone={msg.tone}>{msg.text}</Banner> : null}

      <Section title="Class reminders">
        <T variant="small" muted>
          How long before each class to remind you{Platform.OS === 'web' ? ' (on the mobile app)' : ''}.
        </T>
        <Segmented
          options={REMINDER_OPTIONS}
          value={me.reminder_minutes}
          onChange={(v) => save({ reminder_minutes: v })}
        />
        {Platform.OS !== 'web' ? <Button title="Enable push on this device" kind="secondary" icon="notifications-outline" onPress={testPush} /> : null}
      </Section>

      <Section title="Details">
        <Card style={{ gap: space.md }}>
          <Field label="Full name" value={name} onChangeText={setName} />
          <Field label="Department" value={department} onChangeText={setDepartment} />
          <Button
            title="Save details"
            kind="secondary"
            loading={saving}
            disabled={name.trim() === me.full_name && department.trim() === (me.department ?? '')}
            onPress={() => save({ full_name: name.trim(), department: department.trim() || null })}
          />
        </Card>
      </Section>

      {me.role === 'admin' ? <Button title="Admin: approve lecturers" kind="secondary" icon="shield-checkmark-outline" onPress={() => router.push('/admin')} /> : null}

      <Button title="Sign out" kind="danger" icon="log-out-outline" onPress={out} />
    </Screen>
  );
}
