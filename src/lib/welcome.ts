import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';

// Outside the cache prefix, so signing out doesn't bring the welcome back.
const key = (userId: string) => `eduapp.welcomed.${userId}`;
const listeners = new Set<() => void>();

export async function markWelcomed(userId: string) {
  await AsyncStorage.setItem(key(userId), '1').catch(() => {});
  listeners.forEach((fn) => fn());
}

/** Whether this person has been through the welcome on this device. Undefined until known. */
export function useWelcomed(userId: string) {
  const [seen, setSeen] = useState<boolean | undefined>(undefined);
  useEffect(() => {
    let mounted = true;
    const read = () =>
      AsyncStorage.getItem(key(userId))
        .then((v) => mounted && setSeen(v === '1'))
        // Storage that can't be read must not trap anyone in the welcome.
        .catch(() => mounted && setSeen(true));
    read();
    listeners.add(read);
    return () => {
      mounted = false;
      listeners.delete(read);
    };
  }, [userId]);
  return seen;
}
