import { IBMPlexMono_400Regular, IBMPlexMono_500Medium, useFonts as useMono } from '@expo-google-fonts/ibm-plex-mono';
import {
  IBMPlexSans_400Regular,
  IBMPlexSans_500Medium,
  IBMPlexSans_600SemiBold,
  useFonts as useSans,
} from '@expo-google-fonts/ibm-plex-sans';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { useColorScheme, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Banner, T } from '@/components/ui';
import { AuthProvider, useAuth } from '@/lib/auth';
import { isConfigured } from '@/lib/supabase';
import { font, usePalette } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

function RootStack({ fontsReady }: { fontsReady: boolean }) {
  const { session, profile, loading } = useAuth();
  const p = usePalette();
  const ready = fontsReady && !loading;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  if (!ready) return null;
  const signedIn = Boolean(session && profile);

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: p.bg },
        headerTintColor: p.text,
        headerTitleStyle: { fontFamily: font.medium, fontSize: 16 },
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
        <Stack.Screen name="course/[id]/index" options={{ title: '' }} />
        <Stack.Screen name="course/[id]/add-series" options={{ title: 'Weekly class', presentation: 'modal' }} />
        <Stack.Screen name="course/[id]/announce" options={{ title: 'Announcement', presentation: 'modal' }} />
        <Stack.Screen name="course/[id]/assignment" options={{ title: 'Assignment', presentation: 'modal' }} />
        <Stack.Screen name="course/[id]/exam" options={{ title: 'Exam', presentation: 'modal' }} />
        <Stack.Screen name="session/[id]" options={{ title: '' }} />
        <Stack.Screen name="check-in" options={{ title: 'Check in', presentation: 'modal' }} />
        <Stack.Screen name="admin" options={{ title: 'Lecturer approvals' }} />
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
        Supabase isn’t configured. Copy .env.example to .env, add your project URL and anon key, then restart Expo.
      </Banner>
    </View>
  );
}

export default function RootLayout() {
  const scheme = useColorScheme();
  const [sansLoaded, sansError] = useSans({ IBMPlexSans_400Regular, IBMPlexSans_500Medium, IBMPlexSans_600SemiBold });
  const [monoLoaded, monoError] = useMono({ IBMPlexMono_400Regular, IBMPlexMono_500Medium });
  // A font that fails to load falls back to the system face rather than blocking the app.
  const fontsReady = (sansLoaded || !!sansError) && (monoLoaded || !!monoError);

  return (
    <SafeAreaProvider>
      <ThemeProvider value={scheme === 'dark' ? DarkTheme : DefaultTheme}>
        {isConfigured ? (
          <AuthProvider>
            <RootStack fontsReady={fontsReady} />
          </AuthProvider>
        ) : (
          <MissingConfig />
        )}
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
