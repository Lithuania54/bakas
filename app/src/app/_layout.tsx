import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ToastProvider } from '@/components/ui';
import { listenForNotificationTaps } from '@/lib/push';
import { AppProvider, useApp } from '@/state/app';
import { FONT_FILES, useTheme } from '@/theme';

SplashScreen.preventAutoHideAsync();

function Root() {
  const t = useTheme();
  const { ready } = useApp();
  const [fonts] = useFonts(FONT_FILES);
  useEffect(() => { if (fonts && ready) SplashScreen.hideAsync(); }, [fonts, ready]);
  useEffect(() => listenForNotificationTaps(), []);
  if (!fonts || !ready) return null;
  const sheet = { presentation: 'modal' as const, animation: 'slide_from_bottom' as const };
  return (
    <>
      <StatusBar style={t.dark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.paper } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="onboarding" options={{ animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="auth" options={sheet} />
        <Stack.Screen name="list" options={sheet} />
        <Stack.Screen name="search" options={sheet} />
        <Stack.Screen name="station/[id]" options={sheet} />
        <Stack.Screen name="profile" options={sheet} />
      </Stack>
    </>
  );
}

export default function Layout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AppProvider>
          <ToastProvider>
            <Root />
          </ToastProvider>
        </AppProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
