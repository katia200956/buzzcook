import { Redirect, Tabs } from 'expo-router';
import { TabBar } from '../../components/TabBar';
import { useStore } from '../../components/store';

export default function TabsLayout() {
  const { ready, user, guest, onboarded } = useStore();
  // First launch: four question slides (welcome.tsx), then sign in (or "пізніше") before the app opens.
  if (ready && !user && !guest) return <Redirect href={onboarded ? '/login' : '/welcome'} />;

  // Tabs switch at once, with no fade (Петя, 2026-12-01).
  return (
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
  );
}
