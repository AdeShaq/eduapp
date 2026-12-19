import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { useColorScheme, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Banner, T } from '@/components/ui';
import { AuthProvider, useAuth } from '@/lib/auth';
import { isConfigured } from '@/lib/supabase';
import { usePalette } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

function RootStack() {
  const { session, profile, loading } = useAuth();
  const p = usePalette();

  useEffect(() => {
    if (!loading) SplashScreen.hideAsync().catch(() => {});
  }, [loading]);

  if (loading) return null;
  const signedIn = Boolean(session && profile);

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: p.bg },
        headerTintColor: p.text,
        headerShadowVisible: false,
        contentStyle: { backgroundColor: p.bg },
        headerBackButtonDisplayMode: 'minimal',
      }}>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="sign-in" options={{ headerShown: false }} />
        <Stack.Screen name="sign-up" options={{ title: 'Create account' }} />
      </Stack.Protected>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="course/new" options={{ title: 'New course', presentation: 'modal' }} />
        <Stack.Screen name="course/[id]/index" options={{ title: 'Course' }} />
        <Stack.Screen name="course/[id]/add-series" options={{ title: 'Add weekly class', presentation: 'modal' }} />
        <Stack.Screen name="course/[id]/announce" options={{ title: 'Announcement', presentation: 'modal' }} />
        <Stack.Screen name="course/[id]/assignment" options={{ title: 'New assignment', presentation: 'modal' }} />
        <Stack.Screen name="course/[id]/exam" options={{ title: 'Schedule exam', presentation: 'modal' }} />
        <Stack.Screen name="session/[id]" options={{ title: 'Class' }} />
        <Stack.Screen name="check-in" options={{ title: 'Check in', presentation: 'modal' }} />
        <Stack.Screen name="admin" options={{ title: 'Admin' }} />
      </Stack.Protected>
    </Stack>
  );
}

function MissingConfig() {
  const p = usePalette();
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 24, gap: 12, backgroundColor: p.bg }}>
      <T variant="title">EduAPP</T>
      <Banner tone="danger">
        Supabase isn’t configured. Copy .env.example to .env, add your project URL and anon key, then restart
        Expo.
      </Banner>
    </View>
  );
}

export default function RootLayout() {
  const scheme = useColorScheme();
  return (
    <SafeAreaProvider>
      <ThemeProvider value={scheme === 'dark' ? DarkTheme : DefaultTheme}>
        {isConfigured ? (
          <AuthProvider>
            <RootStack />
          </AuthProvider>
        ) : (
          <MissingConfig />
        )}
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
