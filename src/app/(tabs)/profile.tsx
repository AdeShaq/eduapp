import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';

import { toast } from '@/components/toast';
import { Badge, Button, Card, Empty, Field, IconChip, List, ListRow, Screen, Section, Segmented, T } from '@/components/ui';
import { useAuth, useMe } from '@/lib/auth';
import { clearCache } from '@/lib/cache';
import { updateProfile } from '@/lib/data';
import { pushIsOn, registerForPush, sendSampleAlert, unregisterPush } from '@/lib/notifications';
import { errorMessage } from '@/lib/supabase';
import { radius, space, usePalette } from '@/theme';

const REMINDER_OPTIONS = [
  { label: 'Off', value: 0 },
  { label: '10 min', value: 10 },
  { label: '15 min', value: 15 },
  { label: '30 min', value: 30 },
  { label: '1 h', value: 60 },
];

/** "Dr Amina Bello" -> "AB". */
const initials = (name: string) =>
  name
    .trim()
    .replace(/^(dr|prof|mr|mrs|ms)\.?\s+/i, '')
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('') || '?';

export default function Profile() {
  const p = usePalette();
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
  const roleLabel = { student: 'Student', lecturer: pending ? 'Lecturer · pending' : 'Lecturer', admin: 'Admin' }[me.role];

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingTop: space.sm }}>
        <View style={{ width: 68, height: 68, borderRadius: radius.xl, backgroundColor: p.primary, alignItems: 'center', justifyContent: 'center' }}>
          <T variant="title" color={p.onPrimary}>
            {initials(me.full_name)}
          </T>
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <T variant="title" numberOfLines={2} style={{ fontSize: 26, lineHeight: 30 }}>
            {me.full_name || 'Profile'}
          </T>
          <T variant="small" tone="secondary" numberOfLines={1}>
            {session?.user.email}
          </T>
          <Badge label={roleLabel} tone={pending ? 'warn' : 'accent'} />
        </View>
      </View>

      <Section title="Notifications">
        {Platform.OS === 'web' ? (
          <Empty icon="phone-portrait-outline" title="Alerts arrive on your phone" body="Open EduAPP on your phone to turn them on" />
        ) : (
          <List>
            <ListRow
              leading={<IconChip name={push ? 'notifications' : 'notifications-off-outline'} tone={push ? 'good' : 'quiet'} />}
              title={push ? 'On for this phone' : push === false ? 'Off for this phone' : 'Checking'}
              sub={push === false ? 'Turn them on to hear about cancelled or moved classes' : 'Class changes, announcements, deadlines and exams'}
              trailing={push === false ? <Button title="Turn on" onPress={enablePush} style={{ minHeight: 40 }} /> : null}
            />
            {push ? <ListRow leading={<IconChip name="paper-plane-outline" />} title="Send me a sample" sub="See what an alert looks like" onPress={sample} chevron /> : null}
          </List>
        )}
        <T variant="label" style={{ marginTop: space.sm }}>
          Remind me before each class
        </T>
        <Segmented options={REMINDER_OPTIONS} value={me.reminder_minutes} onChange={(v) => save({ reminder_minutes: v })} />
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
              leading={<IconChip name="shield-checkmark-outline" />}
              title="Lecturer approvals"
              sub="Approve lecturer accounts so they can create courses"
              onPress={() => router.push('/admin')}
              chevron
            />
          </List>
        </Section>
      ) : null}

      <List>
        <ListRow leading={<IconChip name="help-buoy-outline" />} title="How EduAPP works" sub="A quick look at the main ideas" onPress={() => router.push('/welcome')} chevron />
      </List>

      <View>
        <Button title="Sign out" kind="danger" icon="log-out-outline" onPress={out} />
      </View>
    </Screen>
  );
}
