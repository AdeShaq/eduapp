import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

import { clearCache, PREFIX } from './cache';
import { isNotFound, supabase } from './supabase';
import type { Profile } from './types';

type AuthState = {
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
};

// How often a lecturer waiting for approval checks whether it has come through.
const APPROVAL_CHECK_MS = 20_000;

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(async (s: Session | null) => {
    if (!s) {
      setProfile(null);
      return;
    }
    // Open on the last saved profile, so a slow or missing connection neither
    // blocks the app nor drops the user to the sign-in screen. Sign-out clears it.
    const key = `${PREFIX}profile-${s.user.id}`;
    const saved = await AsyncStorage.getItem(key).catch(() => null);
    if (saved) {
      setProfile((current) => (current?.id === s.user.id ? current : (JSON.parse(saved) as Profile)));
      setLoading(false);
    }
    const { data, error } = await supabase.from('profiles').select('*').eq('id', s.user.id).single();
    if (data) {
      setProfile(data as Profile);
      AsyncStorage.setItem(key, JSON.stringify(data)).catch(() => {});
    } else if (isNotFound(error)) {
      setProfile(null);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      await loadProfile(data.session);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      // Also covers sessions ended by the server, so the next person on this phone never sees saved data.
      if (event === 'SIGNED_OUT') clearCache().catch(() => {});
      setSession(s);
      // Don't await inside the callback: supabase-js holds a lock while it runs.
      setTimeout(() => loadProfile(s), 0);
    });
    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [loadProfile]);

  // Approval happens on the admin's device, so a waiting lecturer has to ask for it.
  const waiting = profile?.role === 'lecturer' && !profile.lecturer_approved;
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(() => loadProfile(session), APPROVAL_CHECK_MS);
    return () => clearInterval(t);
  }, [waiting, session, loadProfile]);

  const value: AuthState = {
    session,
    profile,
    loading,
    refreshProfile: () => loadProfile(session),
    signOut: async () => {
      // 'local' ends this device's session even with no connection.
      await supabase.auth.signOut({ scope: 'local' });
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

/** The signed-in profile. Only call from screens behind the auth guard. */
export function useMe(): Profile {
  const { profile } = useAuth();
  if (!profile) throw new Error('useMe called without a profile');
  return profile;
}

export const canTeach = (p: Profile) => p.role === 'admin' || (p.role === 'lecturer' && p.lecturer_approved);
