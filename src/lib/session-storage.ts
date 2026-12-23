import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

// The session holds the tokens that prove who is signed in, so on a phone it
// lives in the system keystore rather than in plain app storage. Some iOS
// releases reject values over about 2 KB, so it is stored in parts.
const PART = 1800;

const partKey = (key: string, i: number) => `${key}.${i}`;

async function readParts(key: string): Promise<string | null> {
  const count = Number(await SecureStore.getItemAsync(`${key}.count`));
  if (!count) return null;
  const parts = await Promise.all(Array.from({ length: count }, (_, i) => SecureStore.getItemAsync(partKey(key, i))));
  return parts.some((p) => p === null) ? null : parts.join('');
}

async function removeItem(key: string) {
  const count = Number(await SecureStore.getItemAsync(`${key}.count`).catch(() => null));
  await SecureStore.deleteItemAsync(`${key}.count`);
  await Promise.all(Array.from({ length: count || 0 }, (_, i) => SecureStore.deleteItemAsync(partKey(key, i))));
}

async function setItem(key: string, value: string) {
  // Remove first: a write cut short then reads as signed out, never as a mix of two sessions.
  await removeItem(key);
  const count = Math.ceil(value.length / PART);
  for (let i = 0; i < count; i++) {
    await SecureStore.setItemAsync(partKey(key, i), value.slice(i * PART, (i + 1) * PART));
  }
  await SecureStore.setItemAsync(`${key}.count`, String(count));
}

async function getItem(key: string): Promise<string | null> {
  // An unreadable keystore entry (restored phone, changed keys) means signing in again, not a crash.
  const saved = await readParts(key).catch(() => null);
  if (saved !== null) return saved;

  // Versions before this one kept the session in plain storage. Move it once.
  const old = await AsyncStorage.getItem(key);
  if (old === null) return null;
  await setItem(key, old);
  await AsyncStorage.removeItem(key);
  return old;
}

export const secureSessionStorage = {
  getItem,
  setItem,
  removeItem: async (key: string) => {
    await AsyncStorage.removeItem(key);
    await removeItem(key);
  },
};
