import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';

import { errorMessage, isNotFound } from './supabase';

// A tiny refresh bus: realtime events and mutations call invalidate() and every
// mounted query refetches. Keeps screens in sync without a state library.
const listeners = new Set<() => void>();
export function invalidate() {
  listeners.forEach((fn) => fn());
}

export const PREFIX = 'eduapp.cache.';

export async function clearCache() {
  const keys = await AsyncStorage.getAllKeys();
  await AsyncStorage.multiRemove(keys.filter((k) => k.startsWith(PREFIX)));
}

/**
 * Fetches data and keeps the last good copy on the device. The stored copy is
 * shown at once (and is all there is when offline); fresh data replaces it.
 */
export function useCachedQuery<T>(key: string | null, fetcher: () => Promise<T>) {
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [offline, setOffline] = useState(false);
  const fetcherRef = useRef(fetcher);
  useEffect(() => {
    fetcherRef.current = fetcher;
  });

  const run = useCallback(
    async (manual = false) => {
      if (!key) return;
      if (manual) setRefreshing(true);
      try {
        const fresh = await fetcherRef.current();
        setData(fresh);
        setError(null);
        setOffline(false);
        AsyncStorage.setItem(PREFIX + key, JSON.stringify(fresh)).catch(() => {});
      } catch (e) {
        setError(errorMessage(e));
        if (isNotFound(e)) {
          // Deleted, or no longer visible to this user: the saved copy is wrong, not just old.
          setData(undefined);
          setOffline(false);
          AsyncStorage.removeItem(PREFIX + key).catch(() => {});
        } else {
          setOffline(true);
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [key],
  );

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    AsyncStorage.getItem(PREFIX + key)
      .then((raw) => {
        if (!cancelled && raw) {
          setData(JSON.parse(raw) as T);
          setLoading(false);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) run();
      });
    const listener = () => run();
    listeners.add(listener);
    return () => {
      cancelled = true;
      listeners.delete(listener);
    };
  }, [key, run]);

  return { data, error, loading, refreshing, offline, refresh: () => run(true) };
}
