import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

export const isConfigured = Boolean(url && anonKey);

export const supabase = createClient(url ?? 'http://localhost:54321', anonKey ?? 'missing-key', {
  auth: {
    // During static web rendering there is no window, so skip persistent storage.
    storage: Platform.OS === 'web' && typeof window === 'undefined' ? undefined : AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Refresh tokens only while the app is in the foreground.
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

/** True when a single-row read found nothing: the row is gone or not visible to this user. */
export const isNotFound = (e: unknown) => !!e && typeof e === 'object' && 'code' in e && e.code === 'PGRST116';

/** Turns a Supabase/Postgres error into a sentence suitable for the UI. */
export function errorMessage(e: unknown): string {
  if (isNotFound(e)) return 'This is no longer available.';
  if (e && typeof e === 'object' && 'message' in e && typeof e.message === 'string') {
    return e.message.replace(/^.*?exception: /i, '');
  }
  return 'Something went wrong. Please try again.';
}
