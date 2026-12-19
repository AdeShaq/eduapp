import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

import { invalidate } from './cache';
import { sessionsBetween, upcomingAssignments, upcomingExams } from './data';
import { buildReminders, registerForPush, scheduleReminders } from './notifications';
import { supabase } from './supabase';
import type { Profile } from './types';

function openFromData(data: Record<string, unknown> | undefined) {
  if (!data) return;
  if (typeof data.session_id === 'string') router.push(`/session/${data.session_id}`);
  else if (typeof data.course_id === 'string') router.push(`/course/${data.course_id}`);
  else router.push('/inbox');
}

/**
 * Keeps the signed-in app current: realtime refresh, push registration,
 * local class reminders, and opening the right screen from a tapped alert.
 */
export function useLiveUpdates(profile: Profile) {
  const reminderMinutes = useRef(profile.reminder_minutes);
  useEffect(() => {
    reminderMinutes.current = profile.reminder_minutes;
  });

  // Realtime: any inbox row or session change refreshes open screens.
  useEffect(() => {
    const channel = supabase
      .channel(`live-${profile.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${profile.id}` }, () =>
        invalidate(),
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'class_sessions' }, () => invalidate())
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [profile.id]);

  useEffect(() => {
    registerForPush(profile.id);
  }, [profile.id]);

  // Rebuild local reminders for the next 7 days whenever the timetable may have changed.
  useEffect(() => {
    if (Platform.OS === 'web') return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const sync = async () => {
      try {
        const now = new Date();
        const [sessions, assignments, exams] = await Promise.all([
          sessionsBetween(now, new Date(now.getTime() + 7 * 24 * 3600e3)),
          upcomingAssignments(),
          upcomingExams(),
        ]);
        await scheduleReminders(buildReminders(sessions, assignments, exams, reminderMinutes.current));
      } catch {
        // Offline: keep whatever reminders are already scheduled.
      }
    };
    sync();
    const channel = supabase
      .channel(`reminders-${profile.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${profile.id}` }, () => {
        clearTimeout(timer);
        timer = setTimeout(sync, 2000);
      })
      .subscribe();
    return () => {
      clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [profile.id, profile.reminder_minutes]);

  // Tapping a notification opens the session or course it is about.
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const last = Notifications.getLastNotificationResponse();
    if (last) openFromData(last.notification.request.content.data);
    const sub = Notifications.addNotificationResponseReceivedListener((r) =>
      openFromData(r.notification.request.content.data),
    );
    return () => sub.remove();
  }, []);
}
