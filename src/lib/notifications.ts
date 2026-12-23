import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { removePushToken, savePushToken } from './data';
import { time } from './dates';
import type { Assignment, ClassSession, Exam } from './types';

const native = Platform.OS === 'ios' || Platform.OS === 'android';
const TOKEN_KEY = 'eduapp.pushToken';

if (native) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

async function ensureChannels() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('updates', {
    name: 'Class changes & announcements',
    importance: AndroidImportance.HIGH,
  });
  await Notifications.setNotificationChannelAsync('reminders', {
    name: 'Class reminders',
    importance: AndroidImportance.DEFAULT,
  });
}

async function hasPermission(ask: boolean) {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted || !ask) return current.granted;
  const next = await Notifications.requestPermissionsAsync();
  return next.granted;
}

/** Shows the system permission prompt if it hasn't been answered yet. */
export async function askToNotify(): Promise<boolean> {
  if (!native) return false;
  await ensureChannels(); // Android 13+ only shows the prompt once a channel exists.
  return hasPermission(true);
}

/**
 * Asks for permission and stores this device's Expo push token so the server
 * can push class changes and announcements. Returns a reason when it can't.
 */
export async function registerForPush(userId: string): Promise<string | null> {
  if (!native) return 'Push notifications need the iOS or Android app.';
  if (!Device.isDevice) return 'Push notifications need a physical device.';
  if (!(await askToNotify())) return 'Notifications are turned off for EduAPP in system settings.';

  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId ?? undefined;
  if (!projectId) return 'Set an EAS project ID (npx eas-cli init) to receive push notifications.';

  try {
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    await savePushToken(userId, token);
    await AsyncStorage.setItem(TOKEN_KEY, token);
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : 'Could not register for push notifications.';
  }
}

/** Call before signing out so a shared phone stops getting someone else's alerts. */
export async function unregisterPush(userId: string) {
  const token = await AsyncStorage.getItem(TOKEN_KEY);
  if (token) {
    // If the server can't be told, stop this phone from receiving alerts at all.
    await removePushToken(userId, token).catch(() => Notifications.unregisterForNotificationsAsync().catch(() => {}));
  }
  await AsyncStorage.removeItem(TOKEN_KEY);
  if (native) await Notifications.cancelAllScheduledNotificationsAsync();
}

// iOS keeps at most 64 pending local notifications; stay under it.
const MAX_SCHEDULED = 60;

type Reminder = { at: Date; title: string; body: string; data: Record<string, string> };

/** `minutesBefore` 0 means class reminders are off; deadlines and exams still remind. */
export function buildReminders(
  sessions: ClassSession[],
  assignments: Assignment[],
  exams: Exam[],
  minutesBefore: number,
  now = new Date(),
): Reminder[] {
  const out: Reminder[] = [];
  for (const s of sessions) {
    if (!minutesBefore || s.status === 'cancelled') continue;
    const at = new Date(new Date(s.starts_at).getTime() - minutesBefore * 60e3);
    out.push({
      at,
      title: `${s.course?.code ?? 'Class'} in ${minutesBefore} min`,
      body: `${s.kind[0].toUpperCase()}${s.kind.slice(1)} at ${time(s.starts_at)}${s.location ? ` · ${s.location}` : ''}`,
      data: { session_id: s.id },
    });
  }
  for (const a of assignments) {
    out.push({
      at: new Date(new Date(a.due_at).getTime() - 24 * 3600e3),
      title: `${a.course?.code ?? ''} due tomorrow`.trim(),
      body: `${a.title} is due at ${time(a.due_at)}.`,
      data: { course_id: a.course_id },
    });
  }
  for (const e of exams) {
    const start = new Date(e.starts_at).getTime();
    const seat = e.exam_seats?.[0]?.seat;
    const where = [e.venue, seat && `seat ${seat}`].filter(Boolean).join(', ');
    out.push(
      {
        at: new Date(start - 24 * 3600e3),
        title: `${e.course?.code ?? ''} exam tomorrow`.trim(),
        body: `${e.title} at ${time(e.starts_at)}${where ? ` · ${where}` : ''}`,
        data: { course_id: e.course_id },
      },
      {
        at: new Date(start - 3600e3),
        title: `${e.course?.code ?? ''} exam in 1 hour`.trim(),
        body: `${e.title}${where ? ` · ${where}` : ''}`,
        data: { course_id: e.course_id },
      },
    );
  }
  return out
    .filter((r) => r.at.getTime() > now.getTime())
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .slice(0, MAX_SCHEDULED);
}

/** Replaces all scheduled local reminders with the given set. */
export async function scheduleReminders(reminders: Reminder[]) {
  if (!native) return;
  if (!(await hasPermission(false))) return;
  await ensureChannels();
  await Notifications.cancelAllScheduledNotificationsAsync();
  for (const r of reminders) {
    await Notifications.scheduleNotificationAsync({
      content: { title: r.title, body: r.body, data: r.data, sound: 'default' },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at, channelId: 'reminders' },
    });
  }
}

/** Whether alerts can appear on this phone and class changes can be pushed to it. */
export async function pushIsOn(): Promise<boolean> {
  if (!native) return false;
  return (await hasPermission(false)) && !!(await AsyncStorage.getItem(TOKEN_KEY));
}

/** Shows a sample alert a few seconds from now, so there's time to leave the app and see it arrive. */
export async function sendSampleAlert(seconds = 5) {
  await ensureChannels();
  await Notifications.scheduleNotificationAsync({
    content: { title: 'CSC 201 moved to Room 14', body: 'This is a sample. Real class changes look like this.', data: {}, sound: 'default' },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds, channelId: 'updates' },
  });
}
