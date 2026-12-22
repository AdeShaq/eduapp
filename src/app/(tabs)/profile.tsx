import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, View } from 'react-native';

import { Badge, Banner, Button, Card, Field, Header, Icon, List, ListRow, Screen, Section, Segmented, T } from '@/components/ui';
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
      setMsg({ tone: 'accent', text: 'Saved' });
    } catch (e) {
      setMsg({ tone: 'danger', text: errorMessage(e) });
    } finally {
      setSaving(false);
    }
  }

  async function enablePush() {
    const problem = await registerForPush(me.id);
    setMsg(problem ? { tone: 'warn', text: problem } : { tone: 'accent', text: 'This phone will get push notifications' });
  }

  async function out() {
    await unregisterPush(me.id);
    await clearCache();
    await signOut();
  }

  const pending = me.role === 'lecturer' && !me.lecturer_approved;
  const roleLabel = { student: 'Student', lecturer: pending ? 'Lecturer · pending' : 'Lecturer', admin: 'Admin' }[me.role];

  return (
    <Screen>
      <Header title={me.full_name || 'Profile'} sub={session?.user.email} action={<Badge label={roleLabel} tone={pending ? 'warn' : 'neutral'} />} />

      {msg ? <Banner tone={msg.tone}>{msg.text}</Banner> : null}

      <Section title="Class reminders">
        <T variant="small" tone="secondary">
          How long before each class this phone reminds you{Platform.OS === 'web' ? '. Reminders run in the mobile app' : ''}
        </T>
        <Segmented options={REMINDER_OPTIONS} value={me.reminder_minutes} onChange={(v) => save({ reminder_minutes: v })} />
        {Platform.OS !== 'web' ? <Button title="Turn on push for this phone" kind="secondary" icon="notifications-outline" onPress={enablePush} /> : null}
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
              leading={<Icon name="shield-checkmark-outline" />}
              title="Lecturer approvals"
              sub="Approve lecturer accounts so they can create courses"
              onPress={() => router.push('/admin')}
              chevron
            />
          </List>
        </Section>
      ) : null}

      <View>
        <Button title="Sign out" kind="danger" icon="log-out-outline" onPress={out} />
      </View>
    </Screen>
  );
}
