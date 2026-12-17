import { Unbounded_300Light, Unbounded_400Regular, Unbounded_500Medium, Unbounded_600SemiBold } from '@expo-google-fonts/unbounded';
import { InterTight_400Regular, InterTight_500Medium, InterTight_600SemiBold, InterTight_700Bold, InterTight_800ExtraBold, InterTight_900Black } from '@expo-google-fonts/inter-tight';
import { useFonts } from 'expo-font';
import { router, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { hideBoot } from '../components/boot';
import { ToastHost } from '../components/motion';
import { Paywall } from '../components/Premium';
import { useReminders, useReminderTaps } from '../components/reminders';
import { StoreProvider } from '../components/store';
import { useTheme } from '../theme';

export default function RootLayout() {
  const [loaded] = useFonts({
    Unbounded_300Light,
    Unbounded_400Regular,
    Unbounded_500Medium,
    Unbounded_600SemiBold,
    InterTight_400Regular,
    InterTight_500Medium,
    InterTight_600SemiBold,
    InterTight_700Bold,
    InterTight_800ExtraBold,
    InterTight_900Black,
  });
  useEffect(() => {
    if (loaded) hideBoot();
  }, [loaded]);
  if (!loaded) return <View style={{ flex: 1, backgroundColor: '#232323' }} />;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <StoreProvider>
        <Root />
      </StoreProvider>
    </GestureHandlerRootView>
  );
}

const openUrl = (url: string) => router.push(url as any);

function Root() {
  const t = useTheme();
  useReminders();
  useReminderTaps(openUrl);
  return (
    <>
      <StatusBar style={t.mode === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.bg[1] } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="cook/[id]" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="diary" />
        <Stack.Screen name="map" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="savings" />
        <Stack.Screen name="login" options={{ animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="onboarding" options={{ animation: 'fade' }} />
        <Stack.Screen name="welcome" options={{ animation: 'fade', gestureEnabled: false }} />
      </Stack>
      <Paywall />
      <ToastHost />
    </>
  );
}
