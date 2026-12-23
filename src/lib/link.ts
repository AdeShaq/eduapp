import * as Linking from 'expo-linking';

import { toast } from '@/components/toast';

import type { ClassSession } from './types';

/** A typed or pasted link, ready to save. Null when empty. The database takes https only. */
export function cleanLink(typed: string): string | null {
  const text = typed.trim();
  if (!text) return null;
  const link = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text.replace(/^https:/i, 'https:') : `https://${text}`;
  if (!/^https:\/\/[^\s/]+\.[^\s]+$/.test(link)) throw new Error('The online link must look like https://meet.google.com/abc.');
  return link;
}

export const openLink = (link: string) =>
  Linking.openURL(link).catch(() => toast('That link could not be opened on this device', 'bad'));

/** Where a class is held, in a word or two. Empty when no one has said. */
export const placeOf = (s: Pick<ClassSession, 'location' | 'link'>) => s.location || (s.link ? 'Online' : '');
