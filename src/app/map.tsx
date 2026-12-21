import { router } from 'expo-router';
import { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FoodMapWebView } from '../components/FoodMapWebView';
import { useStore } from '../components/store';
import { hasShared, SHARED_KEY, SHARED_URL } from '../data/shared';
import { DAYS, weekKey } from '../data';

const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

// Map of places nearby. On the website it is the approved map design (cream 3D buildings, parks
// with 3D trees, night mode with lit windows) running on MapLibre GL in public/food-map/;
// the iPhone app shows the same page in a WebView, so both always have the latest places.
// Nothing left to cook today (no dishes in the plan, or all of them are cooked): the map then
// offers a place to eat nearby straight away.
function usePlanQuery() {
  const { planOf, cooked } = useStore();
  const week = weekKey(0);
  const day = DAYS[(new Date().getDay() + 6) % 7];
  const done = cooked[week] ?? [];
  const left = planOf(week).filter((p) => p.day === day && !done.includes(`${p.day}|${p.meal}`));
  const q = new URLSearchParams();
  if (!left.length) q.set('plan', 'free');
  // Where menu photos from people go: our Supabase storage and its public key (see supabase/menus.sql).
  if (hasShared) { q.set('sb', SHARED_URL); q.set('sk', SHARED_KEY); }
  const text = q.toString();
  return text ? `?${text}` : '';
}

export default function MapScreen() {
  if (Platform.OS === 'web') return <WebFoodMap />;
  return <NativeMap />;
}

function WebFoodMap() {
  const query = usePlanQuery();
  // The page's own round "‹" button asks the app to go back.
  useEffect(() => {
    const on = (e: MessageEvent) => e.data === 'buzzcook:back' && back();
    window.addEventListener('message', on);
    return () => window.removeEventListener('message', on);
  }, []);
  return (
    <View style={{ flex: 1, backgroundColor: '#0d0e10' }}>
      <iframe src={`/food-map/${query}`} title="Карта поруч" allow="geolocation" style={{ flex: 1, border: 0, width: '100%', height: '100%' }} />
    </View>
  );
}

function NativeMap() {
  const insets = useSafeAreaInsets();
  const query = usePlanQuery();
  // The map page draws its own back button and search, so the screen is just the map.
  return (
    <View style={{ flex: 1, paddingTop: insets.top, backgroundColor: '#0d0e10' }}>
      <FoodMapWebView onBack={back} query={query} />
    </View>
  );
}
