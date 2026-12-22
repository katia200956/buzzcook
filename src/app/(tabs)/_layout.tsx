import { Tabs } from 'expo-router';
import { AwardHost } from '../../components/Awards';
import { TabBar } from '../../components/TabBar';

export default function TabsLayout() {
  // The app opens straight on the home tab: the first-launch slides (welcome.tsx) and the sign-in screen
  // (login.tsx) are switched off for now and come back together with the animations (Петя, 2026-12-21).
  // Sign-in is still reachable from the settings.
  // Tabs switch at once, with no fade (Петя, 2026-12-01).
  return (
    <>
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: 'transparent' }, animation: 'none' }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="plan" />
      <Tabs.Screen name="process" />
      <Tabs.Screen name="cart" />
      <Tabs.Screen name="profile" />
      {/* Not a tab button: our own TabBar draws only the main tabs. SDK 58 makes href: null routes unreachable, so it stays a plain screen. */}
      <Tabs.Screen name="recipe/[id]" />
    </Tabs>
    <AwardHost />
    </>
  );
}
