// Slows password guessing on this device and explains security errors plainly.
//
// Supabase Auth is the real gate: it limits sign-in and reset requests per IP on
// the server. This adds a visible, growing wait after repeated wrong passwords,
// so a person (or someone holding their phone) cannot keep guessing.

import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'eduapp-sign-in-guard';
const FREE_ATTEMPTS = 5;
// Waits after the 5th, 6th, 7th... wrong password in a row, in seconds.
const BACKOFF = [30, 60, 120, 300, 900];
// Wrong passwords older than this no longer count.
const WINDOW_MS = 30 * 60 * 1000;

type Entry = { failures: number; lockedUntil: number; last: number };

async function read(): Promise<Entry | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Entry) : null;
  } catch {
    return null;
  }
}

/** Seconds left before the next sign-in is allowed. */
export async function lockRemaining(now = Date.now()): Promise<number> {
  const e = await read();
  return e ? Math.max(0, Math.ceil((e.lockedUntil - now) / 1000)) : 0;
}

/** Records a wrong password. Returns the wait it triggers, in seconds (0 if none). */
export async function recordFailure(now = Date.now()): Promise<number> {
  const prev = await read();
  const failures = prev && now - prev.last < WINDOW_MS ? prev.failures + 1 : 1;
  const over = failures - FREE_ATTEMPTS;
  const wait = over >= 0 ? BACKOFF[Math.min(over, BACKOFF.length - 1)] : 0;
  await AsyncStorage.setItem(KEY, JSON.stringify({ failures, lockedUntil: now + wait * 1000, last: now })).catch(() => {});
  return wait;
}

export async function attemptsLeft(now = Date.now()): Promise<number> {
  const e = await read();
  if (!e || now - e.last >= WINDOW_MS) return FREE_ATTEMPTS;
  return Math.max(0, FREE_ATTEMPTS - e.failures);
}

export async function recordSuccess() {
  await AsyncStorage.removeItem(KEY).catch(() => {});
}

export function formatWait(seconds: number): string {
  if (seconds < 60) return `${seconds} second${seconds === 1 ? '' : 's'}`;
  const m = Math.ceil(seconds / 60);
  return `${m} minute${m === 1 ? '' : 's'}`;
}

type AuthLikeError = { code?: string; status?: number; message?: string } | null | undefined;

export const isWrongPassword = (e: AuthLikeError) => e?.code === 'invalid_credentials';

/** A sentence for an auth error that never says which half of a login was wrong. */
export function authErrorMessage(e: AuthLikeError): string | null {
  if (!e) return null;
  if (e.status === 429 || e.code?.startsWith('over_')) {
    return e.code === 'over_email_send_rate_limit'
      ? 'Too many emails sent. Wait a few minutes, then try again.'
      : 'Too many attempts from this network. Wait a few minutes, then try again.';
  }
  if (e.code === 'invalid_credentials') return 'The email or password is wrong.';
  if (e.code === 'email_not_confirmed') return 'Confirm your email first. Check your inbox for the link.';
  if (e.code === 'weak_password') return e.message || 'Choose a stronger password.';
  if (e.code === 'user_banned') return 'This account is disabled. Contact your university admin.';
  return null;
}
