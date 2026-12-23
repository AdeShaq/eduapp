import { checkIn, joinCourse } from './data';
import { errorMessage } from './supabase';
import type { ClassSession, Course } from './types';

export type CodeKind = 'join' | 'checkin';
export type Redeemed = { kind: 'join'; course: Course } | { kind: 'checkin'; session: ClassSession };

/** What a QR code holds: a link, so a phone's own camera app can open EduAPP with the code filled in. */
export const codeLink = (kind: CodeKind, code: string) => `eduapp://check-in?${kind === 'join' ? 'for=join&' : ''}code=${code}`;

/** Reads a scanned QR code. Null when it isn't one of ours. */
export function parseScan(data: string): { kind: CodeKind; code: string } | null {
  const link = /^eduapp:\/\/check-in\?(for=join&)?code=([a-z0-9]{6})$/i.exec(data.trim());
  if (link) return { kind: link[1] ? 'join' : 'checkin', code: link[2].toUpperCase() };
  // Shown by app versions before the QR code became a link.
  const old = /^eduapp:checkin:([a-z0-9]{6})$/i.exec(data.trim());
  return old ? { kind: 'checkin', code: old[1].toUpperCase() } : null;
}

const joined = async (code: string): Promise<Redeemed | null> => {
  const course = await joinCourse(code);
  return course && { kind: 'join', course };
};

const checkedIn = async (code: string): Promise<Redeemed | null> => {
  try {
    const session = await checkIn(code);
    return session && { kind: 'checkin', session };
  } catch (e) {
    if (/not enrolled/i.test(errorMessage(e))) {
      throw new Error('This code checks you in to a course you haven’t joined. Join with its course code first.');
    }
    throw e;
  }
};

/**
 * Uses a code. Course codes and check-in codes look the same, so one typed in
 * the wrong place still works: the expected kind is tried first, then the other.
 */
export async function redeemCode(code: string, expected: CodeKind): Promise<Redeemed> {
  const [first, second] = expected === 'join' ? [joined, checkedIn] : [checkedIn, joined];
  const done = (await first(code)) ?? (await second(code));
  if (done) return done;
  throw new Error(
    expected === 'join'
      ? 'No course has that code. Check it with your lecturer.'
      : 'That code is wrong or check-in has closed. Ask your lecturer for the current one.',
  );
}
