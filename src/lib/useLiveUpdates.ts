import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { invalidate } from './cache';
import { sessionsBetween, upcomingAssignments, upcomingExams } from './data';
import { askToNotify, buildReminders, registerForPush, scheduleReminders } from './notifications';
import { supabase } from './supabase';
import type { Profile } from './types';

function openFromData(data: Record<string, unknown> | undefined) {
  if (!data) return;
  if (typeof data.session_id === 'string') router.push(`/session/${data.session_id}`);
  else if (typeof data.course_id === 'string') router.push(`/course/${data.course_id}`);
  else if (data.screen === 'admin') router.push('/admin');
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
    // Changes made while the app was in the background are not sent again.
    const back = AppState.addEventListener('change', (state) => {
      if (state === 'active') invalidate();
    });
    return () => {
      back.remove();
      supabase.removeChannel(channel);
    };
  }, [profile.id]);

  // Reminders can only be scheduled once the permission prompt is answered, so
  // on first launch they wait for it. They don't wait for the push token, which
  // needs the network.
  const [asked, setAsked] = useState(false);
  useEffect(() => {
    askToNotify()
      .catch(() => false)
      .then(() => {
        setAsked(true);
        return registerForPush(profile.id);
      })
      .catch(() => {});
  }, [profile.id]);

  // Rebuild local reminders for the next 7 days whenever the timetable may have changed.
  useEffect(() => {
    if (Platform.OS === 'web' || !asked) return;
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
    const back = AppState.addEventListener('change', (state) => {
      if (state === 'active') sync();
    });
    return () => {
      back.remove();
      clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [asked, profile.id, profile.reminder_minutes]);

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
