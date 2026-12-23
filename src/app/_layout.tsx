import { Barlow_400Regular, Barlow_500Medium, Barlow_600SemiBold, useFonts as useText } from '@expo-google-fonts/barlow';
import { BarlowCondensed_600SemiBold, BarlowCondensed_700Bold, useFonts as useDisplay } from '@expo-google-fonts/barlow-condensed';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useColorScheme, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Intro } from '@/components/intro';
import { ToastHost } from '@/components/toast';
import { Banner, T } from '@/components/ui';
import { AuthProvider, canTeach, useAuth } from '@/lib/auth';
import { isConfigured } from '@/lib/supabase';
import { font, usePalette } from '@/theme';

// These pages do their own arriving and leaving, over the page they came from.
const EXPAND = {
  headerShown: false,
  presentation: 'transparentModal',
  animation: 'none',
  contentStyle: { backgroundColor: 'transparent' },
} as const;

SplashScreen.preventAutoHideAsync().catch(() => {});
// The opening animation starts from the splash picture, so the two must not cross-fade.
SplashScreen.setOptions({ fade: false });

function RootStack({ fontsReady }: { fontsReady: boolean }) {
  const { session, profile, loading } = useAuth();
  const p = usePalette();
  const ready = fontsReady && !loading;
  const signedIn = Boolean(session && profile);

  return (
    <Intro ready={ready}>
      {ready ? (
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: p.bg },
            headerTintColor: p.text,
            headerTitleStyle: { fontFamily: font.display, fontSize: 22 },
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
            <Stack.Screen name="welcome" options={{ headerShown: false, animation: 'fade', gestureEnabled: false }} />
            <Stack.Screen name="course/[id]/index" options={EXPAND} />
            <Stack.Screen name="course/[id]/add-series" options={{ title: 'Class', presentation: 'modal' }} />
            <Stack.Screen name="course/[id]/announce" options={{ title: 'Announcement', presentation: 'modal' }} />
            <Stack.Screen name="course/[id]/assignment" options={{ title: 'Assignment', presentation: 'modal' }} />
            <Stack.Screen name="course/[id]/exam" options={{ title: 'Exam', presentation: 'modal' }} />
            <Stack.Screen name="course/[id]/register" options={{ title: 'Attendance register' }} />
            <Stack.Screen name="session/[id]" options={EXPAND} />
            <Stack.Screen name="check-in" options={{ title: 'Check in', presentation: 'modal' }} />
          </Stack.Protected>
          {/* The database enforces these too; the guards keep the screens from opening by link. */}
          <Stack.Protected guard={signedIn && canTeach(profile!)}>
            <Stack.Screen name="course/new" options={{ title: 'New course', presentation: 'modal' }} />
          </Stack.Protected>
          <Stack.Protected guard={signedIn && profile!.role === 'admin'}>
            <Stack.Screen name="admin" options={{ title: 'Teaching accounts' }} />
          </Stack.Protected>
          <Stack.Screen name="reset-password" options={{ title: 'New password' }} />
        </Stack>
      ) : null}
    </Intro>
  );
}

function MissingConfig() {
  const p = usePalette();
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 24, gap: 12, backgroundColor: p.bg }}>
      <T variant="title">Attenda</T>
      <Banner tone="danger">
        Supabase isn’t configured. Copy .env.example to .env, add your project URL and anon key, then restart Expo.
      </Banner>
    </View>
  );
}

export default function RootLayout() {
  const scheme = useColorScheme();
  const [textLoaded, textError] = useText({ Barlow_400Regular, Barlow_500Medium, Barlow_600SemiBold });
  const [displayLoaded, displayError] = useDisplay({ BarlowCondensed_600SemiBold, BarlowCondensed_700Bold });
  const fontsReady = (textLoaded || !!textError) && (displayLoaded || !!displayError);

  return (
    <GestureHandlerRootView>
      <SafeAreaProvider>
        <ThemeProvider value={scheme === 'dark' ? DarkTheme : DefaultTheme}>
          {isConfigured ? (
            <AuthProvider>
              <RootStack fontsReady={fontsReady} />
            </AuthProvider>
          ) : (
            <MissingConfig />
          )}
          <ToastHost />
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
